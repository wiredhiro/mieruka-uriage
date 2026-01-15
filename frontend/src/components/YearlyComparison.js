import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

function YearlyComparison({ apiBase, isDemo, demoDataBase, clientData }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // クライアントデータから前年比較データを計算
  const clientYearlyData = useMemo(() => {
    if (!clientData || clientData.length === 0) return null;

    const years = [...new Set(clientData.map(d => d.年))].sort();

    if (years.length < 2) {
      return {
        message: '前年比較には2年以上のデータが必要です',
        data: [],
        comparison: null
      };
    }

    const currentYear = years[years.length - 1];
    const previousYear = years[years.length - 2];

    // 月ごとに集計
    const monthlyData = {};
    clientData.forEach(row => {
      if (row.年 === currentYear || row.年 === previousYear) {
        const month = row.月;
        if (!monthlyData[month]) {
          monthlyData[month] = { current: 0, previous: 0 };
        }
        if (row.年 === currentYear) {
          monthlyData[month].current += row.売上;
        } else {
          monthlyData[month].previous += row.売上;
        }
      }
    });

    const comparison = [];
    for (let month = 1; month <= 12; month++) {
      const current = monthlyData[month]?.current || 0;
      const previous = monthlyData[month]?.previous || 0;
      const growthRate = previous > 0 ? ((current - previous) / previous * 100) : 0;

      comparison.push({
        '月': month,
        [`${currentYear}年`]: current,
        [`${previousYear}年`]: previous,
        '前年比': Math.round(growthRate * 10) / 10
      });
    }

    // 年間合計
    const currentTotal = clientData
      .filter(d => d.年 === currentYear)
      .reduce((sum, d) => sum + d.売上, 0);
    const previousTotal = clientData
      .filter(d => d.年 === previousYear)
      .reduce((sum, d) => sum + d.売上, 0);
    const yearlyGrowth = previousTotal > 0
      ? ((currentTotal - previousTotal) / previousTotal * 100)
      : 0;

    return {
      current_year: currentYear,
      previous_year: previousYear,
      data: comparison,
      summary: {
        current_total: currentTotal,
        previous_total: previousTotal,
        growth_rate: Math.round(yearlyGrowth * 10) / 10
      }
    };
  }, [clientData]);

  useEffect(() => {
    // クライアントデータがある場合はAPIを呼ばない
    if (clientData && clientYearlyData) {
      setData(clientYearlyData);
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        let responseData;
        if (isDemo) {
          const response = await fetch(`${demoDataBase}/yearly-comparison.json`);
          responseData = await response.json();
        } else {
          const response = await axios.get(`${apiBase}/yearly-comparison`);
          responseData = response.data;
        }
        setData(responseData);
      } catch (err) {
        setError(err.response?.data?.detail || 'データ取得エラー');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [apiBase, isDemo, demoDataBase, clientData, clientYearlyData]);

  const formatCurrency = (value) => {
    if (value >= 100000000) {
      return `${(value / 100000000).toFixed(1)}億`;
    }
    if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万`;
    }
    return value.toLocaleString();
  };

  if (loading) return <div className="loading">読み込み中...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!data || data.data.length === 0) {
    return <div className="no-data">{data?.message || '前年比較には2年以上のデータが必要です'}</div>;
  }

  const currentYearKey = `${data.current_year}年`;
  const previousYearKey = `${data.previous_year}年`;

  return (
    <div>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data.data} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis
            dataKey="月"
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => `${value}月`}
          />
          <YAxis
            tick={{ fontSize: 12 }}
            tickFormatter={formatCurrency}
          />
          <Tooltip
            formatter={(value, name) => [
              new Intl.NumberFormat('ja-JP', {
                style: 'currency',
                currency: 'JPY'
              }).format(value),
              name
            ]}
            labelFormatter={(label) => `${label}月`}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey={currentYearKey}
            stroke="#667eea"
            strokeWidth={2}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey={previousYearKey}
            stroke="#999"
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>

      {data.summary && (
        <div className="comparison-summary">
          <div className="item">
            <div className="label">{data.current_year}年 合計</div>
            <div className="value">{formatCurrency(data.summary.current_total)}</div>
          </div>
          <div className="item">
            <div className="label">{data.previous_year}年 合計</div>
            <div className="value">{formatCurrency(data.summary.previous_total)}</div>
          </div>
          <div className="item">
            <div className="label">前年比</div>
            <div className={`growth ${data.summary.growth_rate >= 0 ? 'positive' : 'negative'}`}>
              {data.summary.growth_rate >= 0 ? '+' : ''}{data.summary.growth_rate}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default YearlyComparison;
