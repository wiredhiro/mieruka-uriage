#!/usr/bin/env python3
"""デモ用JSONデータ生成スクリプト"""

import json
import random
from datetime import datetime, timedelta

random.seed(42)

# 2023年と2024年のデータを生成
start_date = datetime(2023, 1, 1)
end_date = datetime(2024, 12, 31)

categories = ['食品', '飲料', '日用品', '衣料品', '電子機器']

dates = []
current = start_date
while current <= end_date:
    dates.append(current)
    current += timedelta(days=1)

# データ生成
data = []
for date in dates:
    for category in categories:
        base_sales = {
            '食品': 150000, '飲料': 80000, '日用品': 60000,
            '衣料品': 100000, '電子機器': 200000
        }
        month = date.month
        seasonal_factor = 1.0
        if category == '飲料':
            seasonal_factor = 1.5 if month in [6, 7, 8] else 1.0
        elif category == '衣料品':
            seasonal_factor = 1.3 if month in [3, 4, 9, 10] else 1.0
        elif category == '電子機器':
            seasonal_factor = 1.8 if month == 12 else 1.0

        year_factor = 1.0 if date.year == 2023 else random.uniform(1.05, 1.15)
        weekend_factor = 1.2 if date.weekday() >= 5 else 1.0
        random_factor = random.uniform(0.7, 1.3)

        sales = int(base_sales[category] * seasonal_factor * year_factor * weekend_factor * random_factor)
        data.append({'日付': date, 'カテゴリ': category, '売上': sales, '年': date.year, '月': date.month})

# 1. サマリーデータ
total_sales = sum(d['売上'] for d in data)
summary = {
    "total_sales": total_sales,
    "average_sales": total_sales / len(data),
    "max_sales": max(d['売上'] for d in data),
    "min_sales": min(d['売上'] for d in data),
    "record_count": len(data)
}

# 2. 月次データ
monthly_data = {}
for d in data:
    key = f"{d['年']}-{d['月']:02d}"
    monthly_data[key] = monthly_data.get(key, 0) + d['売上']

monthly = {
    "data": [{"年月": k, "売上": v} for k, v in sorted(monthly_data.items())],
    "available_years": [2023, 2024]
}

# 3. 前年比較データ
comparison = []
for month in range(1, 13):
    current_sales = sum(d['売上'] for d in data if d['年'] == 2024 and d['月'] == month)
    previous_sales = sum(d['売上'] for d in data if d['年'] == 2023 and d['月'] == month)
    growth = ((current_sales - previous_sales) / previous_sales * 100) if previous_sales > 0 else 0
    comparison.append({
        "月": month,
        "2024年": current_sales,
        "2023年": previous_sales,
        "前年比": round(growth, 1)
    })

current_total = sum(d['売上'] for d in data if d['年'] == 2024)
previous_total = sum(d['売上'] for d in data if d['年'] == 2023)
yearly_growth = ((current_total - previous_total) / previous_total * 100) if previous_total > 0 else 0

yearly_comparison = {
    "current_year": 2024,
    "previous_year": 2023,
    "data": comparison,
    "summary": {
        "current_total": current_total,
        "previous_total": previous_total,
        "growth_rate": round(yearly_growth, 1)
    }
}

# 4. カテゴリ別データ
category_sales = {}
for d in data:
    category_sales[d['カテゴリ']] = category_sales.get(d['カテゴリ'], 0) + d['売上']

category = {
    "data": sorted([{"カテゴリ": k, "売上": v} for k, v in category_sales.items()], key=lambda x: -x['売上'])
}

# 5. アップロード情報（デモ用）
upload_info = {
    "message": "デモデータを読み込みました",
    "rows": len(data),
    "columns": ["日付", "カテゴリ", "売上"],
    "date_range": {
        "start": "2023-01-01",
        "end": "2024-12-31"
    }
}

# JSONファイル出力
output_dir = "frontend/public/demo-data"
with open(f"{output_dir}/summary.json", "w", encoding="utf-8") as f:
    json.dump(summary, f, ensure_ascii=False, indent=2)

with open(f"{output_dir}/monthly.json", "w", encoding="utf-8") as f:
    json.dump(monthly, f, ensure_ascii=False, indent=2)

with open(f"{output_dir}/yearly-comparison.json", "w", encoding="utf-8") as f:
    json.dump(yearly_comparison, f, ensure_ascii=False, indent=2)

with open(f"{output_dir}/category.json", "w", encoding="utf-8") as f:
    json.dump(category, f, ensure_ascii=False, indent=2)

with open(f"{output_dir}/upload-info.json", "w", encoding="utf-8") as f:
    json.dump(upload_info, f, ensure_ascii=False, indent=2)

print("デモ用JSONデータを生成しました:")
print(f"  - {output_dir}/summary.json")
print(f"  - {output_dir}/monthly.json")
print(f"  - {output_dir}/yearly-comparison.json")
print(f"  - {output_dir}/category.json")
print(f"  - {output_dir}/upload-info.json")
