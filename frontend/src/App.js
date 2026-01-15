import React, { useState, useCallback, useEffect } from 'react';
import FileUpload from './components/FileUpload';
import SummaryCards from './components/SummaryCards';
import MonthlyChart from './components/MonthlyChart';
import YearlyComparison from './components/YearlyComparison';
import CategoryChart from './components/CategoryChart';
import { ChartIcon, DownloadIcon } from './components/Icons';
import './App.css';

// デモモード判定（環境変数で明示的に指定）
const IS_DEMO = process.env.REACT_APP_DEMO_MODE === 'true';
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';
const DEMO_DATA_BASE = process.env.PUBLIC_URL + '/demo-data';

function App() {
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [uploadInfo, setUploadInfo] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isDemo, setIsDemo] = useState(IS_DEMO);
  const [clientData, setClientData] = useState(null); // クライアントサイド処理用データ

  const handleUploadSuccess = useCallback((info) => {
    setUploadInfo(info);
    setIsDataLoaded(true);
    setRefreshKey(prev => prev + 1);
  }, []);

  // クライアントサイドで処理されたデータを受け取る
  const handleClientData = useCallback((data, info) => {
    setClientData(data);
    setIsDemo(false); // ユーザーがアップロードしたらデモフラグをオフ
  }, []);

  // デモモードでデータを自動読み込み
  const loadDemoData = useCallback(async () => {
    try {
      const response = await fetch(`${DEMO_DATA_BASE}/upload-info.json`);
      const info = await response.json();
      setUploadInfo(info);
      setIsDataLoaded(true);
      setIsDemo(true);
      setClientData(null); // デモデータ使用時はclientDataをクリア
      setRefreshKey(prev => prev + 1);
    } catch (error) {
      console.error('デモデータの読み込みに失敗しました:', error);
    }
  }, []);

  // 初期画面ではビジュアルを表示しない（自動読み込みを無効化）
  // useEffect(() => {
  //   if (IS_DEMO) {
  //     loadDemoData();
  //   }
  // }, [loadDemoData]);

  return (
    <div className="app">
      <header className="header">
        <h1>売上ダッシュボード</h1>
        <p className="subtitle">Excelデータを見える化</p>
        <div className="header-actions">
          {isDemo && isDataLoaded && (
            <span className="demo-badge">DEMO</span>
          )}
          <a
            href={`${process.env.PUBLIC_URL}/template_sales_data.xlsx`}
            download="template_sales_data.xlsx"
            className="header-download"
          >
            <DownloadIcon size={14} />
            サンプルExcel
          </a>
        </div>
      </header>

      <main className="main">
        <FileUpload
          onUploadSuccess={handleUploadSuccess}
          apiBase={API_BASE}
          isDemo={IS_DEMO}
          onClientData={handleClientData}
        />

        {!isDataLoaded && (
          <div className="empty-state">
            <div className="empty-icon"><ChartIcon size={64} color="#667eea" /></div>
            <h2>サンプルExcelをアップロードしてください</h2>
            <p>上のエリアにドラッグ&ドロップ、またはクリックして選択</p>
            <div className="format-hint">
              <h3>必要なカラム:</h3>
              <ul>
                <li><strong>日付</strong> - 売上日（必須）</li>
                <li><strong>売上</strong> - 売上金額（必須）</li>
                <li><strong>カテゴリ</strong> - 商品カテゴリ（任意）</li>
              </ul>
            </div>
          </div>
        )}

        {uploadInfo && (
          <div className="upload-info">
            <span>読込済: {uploadInfo.rows.toLocaleString()}件</span>
            <span>期間: {uploadInfo.date_range.start} ~ {uploadInfo.date_range.end}</span>
            {isDemo && <span className="demo-label">（デモデータ）</span>}
            {clientData && <span className="client-label">（ブラウザ処理）</span>}
          </div>
        )}

        {isDataLoaded && (
          <>
            <SummaryCards
              key={`summary-${refreshKey}`}
              apiBase={API_BASE}
              isDemo={isDemo}
              demoDataBase={DEMO_DATA_BASE}
              clientData={clientData}
            />

            <div className="charts-grid">
              <div className="chart-container">
                <h2>月次売上推移</h2>
                <MonthlyChart
                  key={`monthly-${refreshKey}`}
                  apiBase={API_BASE}
                  isDemo={isDemo}
                  demoDataBase={DEMO_DATA_BASE}
                  clientData={clientData}
                />
              </div>

              <div className="chart-container">
                <h2>前年比較</h2>
                <YearlyComparison
                  key={`yearly-${refreshKey}`}
                  apiBase={API_BASE}
                  isDemo={isDemo}
                  demoDataBase={DEMO_DATA_BASE}
                  clientData={clientData}
                />
              </div>
            </div>

            <div className="chart-container full-width">
              <h2>カテゴリ別売上</h2>
              <CategoryChart
                key={`category-${refreshKey}`}
                apiBase={API_BASE}
                isDemo={isDemo}
                demoDataBase={DEMO_DATA_BASE}
                clientData={clientData}
              />
            </div>
          </>
        )}

      </main>

      <footer className="footer">
        <p>シンプル売上ダッシュボード - Excel依存からの脱却</p>
      </footer>
    </div>
  );
}

export default App;
