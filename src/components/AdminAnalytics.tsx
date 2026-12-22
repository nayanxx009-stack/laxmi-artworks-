import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { IndianRupee, Users, ShoppingBag, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';

export default function AdminAnalytics({ stats, orders }: any) {
  const revenueByDay = orders.reduce((acc: any, order: any) => {
    if (order.paymentStatus !== 'Paid' && order.paymentStatus !== 'Verified') return acc;
    const date = new Date(order.createdAt).toLocaleDateString();
    if (!acc[date]) acc[date] = 0;
    acc[date] += Number(order.amount) || 0;
    return acc;
  }, {});

  const data = Object.keys(revenueByDay)
    .map((date) => ({
      date,
      revenue: revenueByDay[date],
    }))
    .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-14);

  const cards = [
    { label: 'Total Revenue', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: IndianRupee, accent: true },
    { label: 'Total Orders', value: stats.totalOrders, icon: ShoppingBag },
    { label: 'Total Users', value: stats.totalUsers, icon: Users },
    {
      label: 'Conversion',
      value: `${stats.totalUsers > 0 ? Math.round((stats.totalOrders / stats.totalUsers) * 100) : 0}%`,
      icon: TrendingUp,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="p-6 sm:p-8 text-[#F2EFE6] space-y-8"
    >
      <div className="flex items-end justify-between border-b border-[#F2EFE6]/12 pb-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C85A32] mb-1">
            Studio Performance
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-medium text-[#F2EFE6]">
            Dashboard <span className="italic text-[#E9E3D5]">Analytics</span>
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-[#111110] p-6 border border-[#F2EFE6]/12 hover:border-[#C85A32]/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-semibold uppercase tracking-[0.18em] text-[10px] text-[#A6A39A]">
                {card.label}
              </span>
              <card.icon size={16} strokeWidth={1.6} className="text-[#C85A32]" />
            </div>
            <div
              className={`text-3xl font-display tabular-nums ${
                card.accent ? 'text-[#E9E3D5]' : 'text-[#F2EFE6]'
              }`}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#111110] p-6 sm:p-8 border border-[#F2EFE6]/12 h-96 flex flex-col">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E9E3D5]">
            Revenue Trend (Days with Sales)
          </h3>
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#A6A39A]">Last 14 Active Days</span>
        </div>
        {data.length > 0 ? (
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C85A32" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#C85A32" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(242,239,230,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" stroke="#A6A39A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#A6A39A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#191917',
                    borderColor: 'rgba(242,239,230,0.12)',
                    borderRadius: '0px',
                    color: '#F2EFE6',
                  }}
                  itemStyle={{ color: '#C85A32', fontWeight: 600 }}
                  labelStyle={{ color: '#E9E3D5', marginBottom: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#C85A32"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#A6A39A] text-sm font-light">
            Not enough sales data to generate graph.
          </div>
        )}
      </div>
    </motion.div>
  );
}
