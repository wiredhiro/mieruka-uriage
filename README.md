# シンプル売上ダッシュボード

Excelファイルから売上データをインポートし、直感的に可視化するWebアプリケーション。
Excel依存企業の「見える化」の入り口として最適です。

## 機能

- **Excelインポート**: ドラッグ&ドロップで簡単アップロード
- **売上サマリー**: 総売上・平均・最高売上・件数を一目で確認
- **月次推移グラフ**: 年別フィルタ付き棒グラフ
- **前年比較**: 折れ線グラフ + 月別成長率テーブル（ワンクリック）
- **カテゴリ別分析**: 円グラフ + 構成比テーブル

## スクリーンショット

アップロード前:
- シンプルなドラッグ&ドロップエリア
- 必要なカラム形式を表示

アップロード後:
- サマリーカード（総売上/平均/最高/件数）
- 月次売上棒グラフ
- 前年比較折れ線グラフ
- カテゴリ別円グラフ

## 必要環境

- Python 3.10+
- Node.js 18+
- npm

## セットアップ

### 1. バックエンド

```bash
cd backend
pip3 install -r requirements.txt
python3 -m uvicorn main:app --reload --port 8000
```

### 2. フロントエンド

```bash
cd frontend
npm install
npm start
```

### 3. ブラウザでアクセス

http://localhost:3000

## Excelファイル形式

| カラム名 | 必須 | 説明 |
|---------|:----:|------|
| 日付 | ○ | 売上日（YYYY-MM-DD形式推奨） |
| 売上 | ○ | 売上金額（数値） |
| カテゴリ | - | 商品カテゴリ名（任意） |

### サンプルデータ作成

```bash
python3 create_sample_data.py
```

2年分（2023-2024年）のサンプルデータ `sample_sales_data.xlsx` が生成されます。
- 5カテゴリ（食品、飲料、日用品、衣料品、電子機器）
- 季節変動あり
- 前年比成長あり

## ディレクトリ構成

```
mieruka-uriage/
├── backend/
│   ├── main.py              # FastAPI アプリケーション
│   └── requirements.txt     # Python依存パッケージ
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.js           # メインコンポーネント
│   │   ├── App.css          # スタイル
│   │   └── components/
│   │       ├── FileUpload.js
│   │       ├── SummaryCards.js
│   │       ├── MonthlyChart.js
│   │       ├── YearlyComparison.js
│   │       ├── CategoryChart.js
│   │       └── Icons.js
│   └── package.json
├── create_sample_data.py    # サンプルデータ生成スクリプト
├── sample_sales_data.xlsx   # サンプルExcelデータ
└── README.md
```

## 技術スタック

| レイヤー | 技術 |
|---------|------|
| バックエンド | FastAPI, pandas, openpyxl |
| フロントエンド | React, Recharts, Axios |
| スタイリング | CSS (カスタム) |

## API エンドポイント

| メソッド | パス | 説明 |
|---------|------|------|
| GET | / | ヘルスチェック |
| POST | /api/upload | Excelファイルアップロード |
| GET | /api/summary | 売上サマリー取得 |
| GET | /api/monthly | 月次売上データ取得 |
| GET | /api/monthly?year=2024 | 年指定で月次売上取得 |
| GET | /api/yearly-comparison | 前年比較データ取得 |
| GET | /api/category | カテゴリ別売上取得 |
| GET | /api/years | 利用可能な年リスト取得 |

## ライセンス

MIT
