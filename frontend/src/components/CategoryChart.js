import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip
} from 'recharts';

const COLORS = ['#667eea', '#764ba2', '#26a69a', '#ef5350', '#42a5f5', '#ffca28', '#66bb6a', '#ab47bc'];

function CategoryChart({ apiBase, isDemo, demoDataBase, clientData }) {
  const [data, setData] = useState([]);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // クライアントデータからカテゴリ別データを計算
  const clientCategoryData = useMemo(() => {
    if (!clientData || clientData.length === 0) return null;

    // カテゴリがない場合
    const hasCategory = clientData.some(d => d.カテゴリ && d.カテゴリ !== 'null');
    if (!hasCategory) {
      return { message: 'カテゴリカラムがありません', data: [] };
    }

    // カテゴリごとに集計
    const categoryMap = {};
    clientData.forEach(row => {
      const category = row.カテゴリ;
      if (category && category !== 'null') {
        if (!categoryMap[category]) {
          categoryMap[category] = 0;
        }
        categoryMap[category] += row.売上;
      }
    });

    const categoryArray = Object.entries(categoryMap)
      .map(([カテゴリ, 売上]) => ({ カテゴリ, 売上 }))
      .sort((a, b) => b.売上 - a.売上);

    return { data: categoryArray };
  }, [clientData]);

  useEffect(() => {
    // クライアントデータがある場合はAPIを呼ばない
    if (clientData && clientCategoryData) {
      if (clientCategoryData.message) {
        setMessage(clientCategoryData.message);
      }
      setData(clientCategoryData.data || []);
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        let responseData;
        if (isDemo) {
          const response = await fetch(`${demoDataBase}/category.json`);
          responseData = await response.json();
        } else {
          const response = await axios.get(`${apiBase}/category`);
          responseData = response.data;
        }
        if (responseData.message) {
          setMessage(responseData.message);
        }
        setData(responseData.data || []);
      } catch (err) {
        setError(err.response?.data?.detail || 'データ取得エラー');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [apiBase, isDemo, demoDataBase, clientData, clientCategoryData]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency: 'JPY',
      maximumFractionDigits: 0
    }).format(value);
  };

  if (loading) return <div className="loading">読み込み中...</div>;
  if (error) return <div className="error">{error}</div>;
  if (message) return <div className="no-data">{message}</div>;
  if (data.length === 0) return <div className="no-data">カテゴリデータがありません</div>;

  const total = data.reduce((sum, item) => sum + item['売上'], 0);

  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '2rem' }}>
      <div style={{ flex: '0 0 300px' }}>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              outerRadius={100}
              fill="#8884d8"
              dataKey="売上"
              nameKey="カテゴリ"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatCurrency(value)}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div style={{ flex: 1, minWidth: '200px' }}>
        <table className="comparison-table">
          <thead>
            <tr>
              <th>カテゴリ</th>
              <th>売上</th>
              <th>構成比</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => (
              <tr key={item['カテゴリ']}>
                <td style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span
                    style={{
                      width: '12px',
                      height: '12px',
                      backgroundColor: COLORS[index % COLORS.length],
                      borderRadius: '2px',
                      display: 'inline-block'
                    }}
                  />
                  {item['カテゴリ']}
                </td>
                <td>{formatCurrency(item['売上'])}</td>
                <td>{((item['売上'] / total) * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CategoryChart;
