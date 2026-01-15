#!/bin/bash

# 売上ダッシュボード起動スクリプト

echo "=========================================="
echo "  シンプル売上ダッシュボード 起動中..."
echo "=========================================="

cd "$(dirname "$0")"

# サンプルデータが無ければ作成
if [ ! -f "sample_sales_data.xlsx" ]; then
    echo ""
    echo "[1/3] サンプルデータを作成中..."
    python3 create_sample_data.py
fi

# バックエンド起動
echo ""
echo "[2/3] バックエンドを起動中... (ポート: 8000)"
cd backend
pip install -q -r requirements.txt
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

# 少し待機
sleep 3

# フロントエンド起動
echo ""
echo "[3/3] フロントエンドを起動中... (ポート: 3000)"
cd frontend
npm install --silent
npm start &
FRONTEND_PID=$!
cd ..

echo ""
echo "=========================================="
echo "  起動完了！"
echo "  ブラウザで http://localhost:3000 を開いてください"
echo "=========================================="
echo ""
echo "終了するには Ctrl+C を押してください"

# 終了時のクリーンアップ
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM

# プロセスが終了するまで待機
wait
