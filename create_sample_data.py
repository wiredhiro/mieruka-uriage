#!/usr/bin/env python3
"""サンプル売上データ作成スクリプト"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import random

# 乱数シード固定
np.random.seed(42)
random.seed(42)

# 2023年と2024年のデータを生成
start_date = datetime(2023, 1, 1)
end_date = datetime(2024, 12, 31)

# カテゴリ
categories = ['食品', '飲料', '日用品', '衣料品', '電子機器']

# 日付リストを作成
dates = []
current = start_date
while current <= end_date:
    dates.append(current)
    current += timedelta(days=1)

# データ生成
data = []
for date in dates:
    # 各日に複数のカテゴリの売上を生成
    for category in categories:
        # 基本売上（カテゴリによって異なる）
        base_sales = {
            '食品': 150000,
            '飲料': 80000,
            '日用品': 60000,
            '衣料品': 100000,
            '電子機器': 200000
        }

        # 月による変動（季節性）
        month = date.month
        seasonal_factor = 1.0
        if category == '飲料':
            # 夏に売上増
            seasonal_factor = 1.5 if month in [6, 7, 8] else 1.0
        elif category == '衣料品':
            # 春秋に売上増
            seasonal_factor = 1.3 if month in [3, 4, 9, 10] else 1.0
        elif category == '電子機器':
            # 年末に売上増
            seasonal_factor = 1.8 if month == 12 else 1.0

        # 2024年は2023年より5-15%成長
        year_factor = 1.0 if date.year == 2023 else random.uniform(1.05, 1.15)

        # 週末は売上増
        weekend_factor = 1.2 if date.weekday() >= 5 else 1.0

        # ランダム変動
        random_factor = random.uniform(0.7, 1.3)

        sales = int(
            base_sales[category]
            * seasonal_factor
            * year_factor
            * weekend_factor
            * random_factor
        )

        data.append({
            '日付': date,
            'カテゴリ': category,
            '売上': sales
        })

# DataFrameに変換
df = pd.DataFrame(data)

# Excelファイルに保存
output_path = 'sample_sales_data.xlsx'
df.to_excel(output_path, index=False, sheet_name='売上データ')

print(f"サンプルデータを作成しました: {output_path}")
print(f"レコード数: {len(df)}")
print(f"期間: {df['日付'].min().strftime('%Y-%m-%d')} ~ {df['日付'].max().strftime('%Y-%m-%d')}")
print(f"\nカテゴリ別売上合計:")
print(df.groupby('カテゴリ')['売上'].sum().apply(lambda x: f"¥{x:,.0f}"))
print(f"\n年別売上合計:")
df['年'] = df['日付'].dt.year
print(df.groupby('年')['売上'].sum().apply(lambda x: f"¥{x:,.0f}"))
