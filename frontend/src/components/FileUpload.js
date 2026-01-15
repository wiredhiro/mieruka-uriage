import React, { useState, useRef } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { UploadIcon } from './Icons';

// セキュリティ設定
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_ROWS = 100000; // 最大行数
const ALLOWED_EXTENSIONS = ['.xlsx', '.xls'];
const ALLOWED_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel'
];

function FileUpload({ onUploadSuccess, apiBase, isDemo, onClientData }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      validateAndUpload(files[0]);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      validateAndUpload(files[0]);
    }
    // input をリセット（同じファイルを再選択可能に）
    e.target.value = '';
  };

  const validateAndUpload = async (file) => {
    setError(null);

    // 拡張子チェック
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Excelファイル(.xlsx, .xls)のみ対応しています');
      return;
    }

    // MIMEタイプチェック
    if (file.type && !ALLOWED_MIME_TYPES.includes(file.type)) {
      setError('無効なファイル形式です');
      return;
    }

    // ファイルサイズチェック
    if (file.size > MAX_FILE_SIZE) {
      setError(`ファイルサイズが大きすぎます（最大${MAX_FILE_SIZE / (1024 * 1024)}MB）`);
      return;
    }

    // マジックバイトチェック
    const isValid = await validateMagicBytes(file);
    if (!isValid) {
      setError('無効なExcelファイルです');
      return;
    }

    // デモモードの場合はクライアントサイドで処理
    if (isDemo) {
      processClientSide(file);
    } else {
      uploadFile(file);
    }
  };

  const validateMagicBytes = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const arr = new Uint8Array(e.target.result);
        // XLSX (ZIP): PK (0x50 0x4B)
        // XLS (OLE): D0 CF 11 E0
        const isXlsx = arr[0] === 0x50 && arr[1] === 0x4B;
        const isXls = arr[0] === 0xD0 && arr[1] === 0xCF && arr[2] === 0x11 && arr[3] === 0xE0;
        resolve(isXlsx || isXls);
      };
      reader.onerror = () => resolve(false);
      reader.readAsArrayBuffer(file.slice(0, 4));
    });
  };

  // クライアントサイドでExcelを処理（デモモード用）
  const processClientSide = async (file) => {
    setIsUploading(true);
    setError(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        setError('データがありません');
        return;
      }

      if (jsonData.length > MAX_ROWS) {
        setError(`データ行数が多すぎます（最大${MAX_ROWS}行）`);
        return;
      }

      // 必須カラムのチェック
      const firstRow = jsonData[0];
      const hasDate = '日付' in firstRow;
      const hasSales = '売上' in firstRow;

      if (!hasDate || !hasSales) {
        const missing = [];
        if (!hasDate) missing.push('日付');
        if (!hasSales) missing.push('売上');
        setError(`必須カラムがありません: ${missing.join(', ')}。必要なカラム: 日付, 売上`);
        return;
      }

      // データを処理
      const processedData = jsonData.map(row => {
        const date = row['日付'] instanceof Date ? row['日付'] : new Date(row['日付']);
        return {
          日付: date,
          売上: Number(row['売上']) || 0,
          カテゴリ: row['カテゴリ'] ? String(row['カテゴリ']).slice(0, 100) : null,
          年: date.getFullYear(),
          月: date.getMonth() + 1,
          年月: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
        };
      }).filter(row => !isNaN(row.日付.getTime())); // 無効な日付を除外

      if (processedData.length === 0) {
        setError('有効なデータがありません');
        return;
      }

      // 日付範囲を計算
      const dates = processedData.map(r => r.日付);
      const minDate = new Date(Math.min(...dates));
      const maxDate = new Date(Math.max(...dates));

      const uploadInfo = {
        message: 'ファイルを正常に読み込みました（クライアントサイド処理）',
        rows: processedData.length,
        columns: Object.keys(jsonData[0]),
        date_range: {
          start: minDate.toISOString().split('T')[0],
          end: maxDate.toISOString().split('T')[0]
        }
      };

      // 親コンポーネントにデータを渡す
      if (onClientData) {
        onClientData(processedData, uploadInfo);
      }
      onUploadSuccess(uploadInfo);
    } catch (err) {
      console.error('Excel処理エラー:', err);
      setError('Excelファイルの処理に失敗しました');
    } finally {
      setIsUploading(false);
    }
  };

  const uploadFile = async (file) => {
    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${apiBase}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000, // 30秒タイムアウト
      });
      onUploadSuccess(response.data);
    } catch (err) {
      if (err.code === 'ECONNABORTED') {
        setError('アップロードがタイムアウトしました');
      } else if (err.response?.status === 429) {
        setError('アップロード回数制限に達しました。しばらく待ってから再試行してください');
      } else {
        setError(err.response?.data?.detail || 'アップロードに失敗しました');
      }
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div>
      <div
        className={`file-upload ${isDragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <div className="icon"><UploadIcon size={48} color="#667eea" /></div>
        {isUploading ? (
          <p>処理中...</p>
        ) : (
          <>
            <p>サンプルのExcelファイルをドラッグ&ドロップ</p>
            <p className="formats">または、クリックしてファイルを選択（最大10MB）</p>
            {isDemo && <p className="demo-notice">※ デモモード：ブラウザ内で処理されます（サーバー送信なし）</p>}
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>
      {error && <div className="error">{error}</div>}
    </div>
  );
}

export default FileUpload;
