from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import pandas as pd
from io import BytesIO
from typing import Optional
import os

# セキュリティ設定
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
MAX_ROWS = 100000  # 最大行数
ALLOWED_EXTENSIONS = {'.xlsx', '.xls'}
ALLOWED_ORIGINS = os.getenv('ALLOWED_ORIGINS', 'http://localhost:3000').split(',')

# レート制限
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="売上ダッシュボード API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# グローバルにデータを保持（デモ用）
sales_data = None


def validate_file(file: UploadFile, contents: bytes):
    """ファイルのセキュリティ検証"""
    # 拡張子チェック
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"許可されていないファイル形式です。対応形式: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # ファイルサイズチェック
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"ファイルサイズが大きすぎます。最大: {MAX_FILE_SIZE // (1024*1024)}MB"
        )

    # マジックバイトチェック（Excelファイルの検証）
    # XLSX: PK (ZIP形式)
    # XLS: D0 CF 11 E0 (OLE形式)
    xlsx_magic = b'PK'
    xls_magic = b'\xd0\xcf\x11\xe0'

    if not (contents[:2] == xlsx_magic or contents[:4] == xls_magic):
        raise HTTPException(
            status_code=400,
            detail="無効なExcelファイルです"
        )


def sanitize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """DataFrameのサニタイズ"""
    # 行数制限
    if len(df) > MAX_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"データ行数が多すぎます。最大: {MAX_ROWS}行"
        )

    # 文字列カラムのサニタイズ（XSS対策）
    for col in df.select_dtypes(include=['object']).columns:
        df[col] = df[col].astype(str).str.slice(0, 100)  # 最大100文字
        # HTMLエスケープ
        df[col] = df[col].str.replace('<', '&lt;', regex=False)
        df[col] = df[col].str.replace('>', '&gt;', regex=False)
        df[col] = df[col].str.replace('"', '&quot;', regex=False)

    # 数値カラムの検証
    if '売上' in df.columns:
        df['売上'] = pd.to_numeric(df['売上'], errors='coerce').fillna(0)
        # 異常値の制限
        df['売上'] = df['売上'].clip(lower=0, upper=1e12)

    return df


@app.get("/")
def read_root():
    return {"message": "売上ダッシュボード API"}


@app.post("/api/upload")
@limiter.limit("10/minute")  # 1分間に10回まで
async def upload_excel(request: Request, file: UploadFile = File(...)):
    """Excelファイルをアップロードして解析"""
    global sales_data

    try:
        contents = await file.read()

        # セキュリティ検証
        validate_file(file, contents)

        df = pd.read_excel(BytesIO(contents))

        # 必須カラムのチェック
        required_columns = ['日付', '売上']
        missing = [col for col in required_columns if col not in df.columns]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"必須カラムがありません: {', '.join(missing)}。必要なカラム: 日付, 売上"
            )

        # サニタイズ
        df = sanitize_dataframe(df)

        # 日付をdatetime型に変換
        df['日付'] = pd.to_datetime(df['日付'], errors='coerce')
        df = df.dropna(subset=['日付'])  # 無効な日付の行を削除

        if len(df) == 0:
            raise HTTPException(status_code=400, detail="有効なデータがありません")

        df['年'] = df['日付'].dt.year
        df['月'] = df['日付'].dt.month
        df['年月'] = df['日付'].dt.strftime('%Y-%m')

        sales_data = df

        return {
            "message": "ファイルを正常に読み込みました",
            "rows": len(df),
            "columns": list(df.columns),
            "date_range": {
                "start": df['日付'].min().strftime('%Y-%m-%d'),
                "end": df['日付'].max().strftime('%Y-%m-%d')
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail="ファイル処理エラー")


@app.get("/api/summary")
@limiter.limit("30/minute")
def get_summary(request: Request):
    """売上サマリーを取得"""
    if sales_data is None:
        raise HTTPException(status_code=404, detail="データがありません。まずExcelファイルをアップロードしてください。")

    total_sales = sales_data['売上'].sum()
    avg_sales = sales_data['売上'].mean()
    max_sales = sales_data['売上'].max()
    min_sales = sales_data['売上'].min()

    return {
        "total_sales": float(total_sales),
        "average_sales": float(avg_sales),
        "max_sales": float(max_sales),
        "min_sales": float(min_sales),
        "record_count": len(sales_data)
    }


@app.get("/api/monthly")
@limiter.limit("30/minute")
def get_monthly_sales(request: Request, year: Optional[int] = None):
    """月次売上データを取得"""
    if sales_data is None:
        raise HTTPException(status_code=404, detail="データがありません。まずExcelファイルをアップロードしてください。")

    df = sales_data.copy()

    if year:
        # 年の範囲チェック
        if year < 1900 or year > 2100:
            raise HTTPException(status_code=400, detail="無効な年です")
        df = df[df['年'] == year]

    monthly = df.groupby(['年', '月'])['売上'].sum().reset_index()
    monthly['年月'] = monthly.apply(lambda x: f"{int(x['年'])}-{int(x['月']):02d}", axis=1)

    return {
        "data": monthly[['年月', '売上']].to_dict(orient='records'),
        "available_years": sorted(sales_data['年'].unique().tolist())
    }


@app.get("/api/yearly-comparison")
@limiter.limit("30/minute")
def get_yearly_comparison(request: Request):
    """前年比較データを取得"""
    if sales_data is None:
        raise HTTPException(status_code=404, detail="データがありません。まずExcelファイルをアップロードしてください。")

    years = sorted(sales_data['年'].unique())

    if len(years) < 2:
        return {
            "message": "前年比較には2年以上のデータが必要です",
            "data": [],
            "comparison": None
        }

    current_year = years[-1]
    previous_year = years[-2]

    current_data = sales_data[sales_data['年'] == current_year].groupby('月')['売上'].sum()
    previous_data = sales_data[sales_data['年'] == previous_year].groupby('月')['売上'].sum()

    comparison = []
    for month in range(1, 13):
        current = float(current_data.get(month, 0))
        previous = float(previous_data.get(month, 0))
        growth_rate = ((current - previous) / previous * 100) if previous > 0 else 0

        comparison.append({
            "月": month,
            f"{current_year}年": current,
            f"{previous_year}年": previous,
            "前年比": round(growth_rate, 1)
        })

    # 年間合計
    current_total = float(sales_data[sales_data['年'] == current_year]['売上'].sum())
    previous_total = float(sales_data[sales_data['年'] == previous_year]['売上'].sum())
    yearly_growth = ((current_total - previous_total) / previous_total * 100) if previous_total > 0 else 0

    return {
        "current_year": int(current_year),
        "previous_year": int(previous_year),
        "data": comparison,
        "summary": {
            "current_total": current_total,
            "previous_total": previous_total,
            "growth_rate": round(yearly_growth, 1)
        }
    }


@app.get("/api/category")
@limiter.limit("30/minute")
def get_category_sales(request: Request):
    """カテゴリ別売上（カテゴリカラムがある場合）"""
    if sales_data is None:
        raise HTTPException(status_code=404, detail="データがありません。まずExcelファイルをアップロードしてください。")

    if 'カテゴリ' not in sales_data.columns:
        return {"message": "カテゴリカラムがありません", "data": []}

    category_sales = sales_data.groupby('カテゴリ')['売上'].sum().reset_index()
    category_sales = category_sales.sort_values('売上', ascending=False)

    return {
        "data": category_sales.to_dict(orient='records')
    }


@app.get("/api/years")
@limiter.limit("30/minute")
def get_available_years(request: Request):
    """利用可能な年のリストを取得"""
    if sales_data is None:
        raise HTTPException(status_code=404, detail="データがありません")

    return {"years": sorted(sales_data['年'].unique().tolist())}
