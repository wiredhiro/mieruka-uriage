import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

function MonthlyChart({ apiBase, isDemo, demoDataBase, clientData }) {
  const [data, setData] = useState([]);
  const [allData, setAllData] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // クライアントデータから月次データを計算
  const clientMonthlyData = useMemo(() => {
    if (!clientData || clientData.length === 0) return null;

    // 年月ごとに集計
    const monthlyMap = {};
    clientData.forEach(row => {
      const key = row.年月;
      if (!monthlyMap[key]) {
        monthlyMap[key] = 0;
      }
      monthlyMap[key] += row.売上;
    });

    const monthlyArray = Object.entries(monthlyMap)
      .map(([年月, 売上]) => ({ 年月, 売上 }))
      .sort((a, b) => a.年月.localeCompare(b.年月));

    // 利用可能な年を抽出
    const availableYears = [...new Set(clientData.map(d => d.年))].sort();

    return { data: monthlyArray, available_years: availableYears };
  }, [clientData]);

  useEffect(() => {
    // クライアントデータがある場合はAPIを呼ばない
    if (clientData && clientMonthlyData) {
      setAllData(clientMonthlyData.data);
      setData(clientMonthlyData.data);
      setYears(clientMonthlyData.available_years);
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        let responseData;
        if (isDemo) {
          const response = await fetch(`${demoDataBase}/monthly.json`);
          responseData = await response.json();
          setAllData(responseData.data);
        } else {
          const response = await axios.get(`${apiBase}/monthly`, {
            params: selectedYear ? { year: selectedYear } : {}
          });
          responseData = response.data;
        }

        if (isDemo && selectedYear) {
          const filtered = allData.filter(d => d['年月'].startsWith(String(selectedYear)));
          setData(filtered);
        } else {
          setData(responseData.data);
        }

        if (!selectedYear && responseData.available_years?.length > 0) {
          setYears(responseData.available_years);
        }
      } catch (err) {
        setError(err.response?.data?.detail || 'データ取得エラー');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [apiBase, selectedYear, isDemo, demoDataBase, allData, clientData, clientMonthlyData]);

  // 年フィルタ（デモモード・クライアントデータ用）
  useEffect(() => {
    if ((isDemo || clientData) && allData.length > 0) {
      if (selectedYear) {
        const filtered = allData.filter(d => d['年月'].startsWith(String(selectedYear)));
        setData(filtered);
      } else {
        setData(allData);
      }
    }
  }, [selectedYear, allData, isDemo, clientData]);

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
  if (data.length === 0) return <div className="no-data">データがありません</div>;

  return (
    <div>
      <div className="year-selector">
        <button
          className={`year-btn ${selectedYear === null ? 'active' : ''}`}
          onClick={() => setSelectedYear(null)}
        >
          全期間
        </button>
        {years.map(year => (
          <button
            key={year}
            className={`year-btn ${selectedYear === year ? 'active' : ''}`}
            onClick={() => setSelectedYear(year)}
          >
            {year}年
          </button>
        ))}
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis
            dataKey="年月"
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => {
              const parts = value.split('-');
              return `${parts[1]}月`;
            }}
          />
          <YAxis
            tick={{ fontSize: 12 }}
            tickFormatter={formatCurrency}
          />
          <Tooltip
            formatter={(value) => [
              new Intl.NumberFormat('ja-JP', {
                style: 'currency',
                currency: 'JPY'
              }).format(value),
              '売上'
            ]}
            labelFormatter={(label) => label}
          />
          <Bar dataKey="売上" fill="#667eea" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default MonthlyChart;
