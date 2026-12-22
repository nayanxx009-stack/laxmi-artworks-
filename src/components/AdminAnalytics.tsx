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
      className="p-6 sm:p-8 text-[#F5F2EC] space-y-8"
    >
      <div className="flex items-end justify-between border-b border-[#292929] pb-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D9541E] mb-1">
            Studio Performance
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-medium text-[#F5F2EC]">
            Dashboard <span className="italic text-[#F3EEE3]">Analytics</span>
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-[#111111] p-6 border border-[#292929] hover:border-[#D9541E]/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-semibold uppercase tracking-[0.18em] text-[10px] text-[#A5A5A5]">
                {card.label}
              </span>
              <card.icon size={16} strokeWidth={1.6} className="text-[#D9541E]" />
            </div>
            <div
              className={`text-3xl font-display tabular-nums ${
                card.accent ? 'text-[#F3EEE3]' : 'text-[#F5F2EC]'
              }`}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#111111] p-6 sm:p-8 border border-[#292929] h-96 flex flex-col">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F3EEE3]">
            Revenue Trend (Days with Sales)
          </h3>
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#A5A5A5]">Last 14 Active Days</span>
        </div>
        {data.length > 0 ? (
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D9541E" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#D9541E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#292929" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" stroke="#A5A5A5" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#A5A5A5"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#191919',
                    borderColor: '#292929',
                    borderRadius: '0px',
                    color: '#F5F2EC',
                  }}
                  itemStyle={{ color: '#D9541E', fontWeight: 600 }}
                  labelStyle={{ color: '#F3EEE3', marginBottom: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#D9541E"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#A5A5A5] text-sm font-light">
            Not enough sales data to generate graph.
          </div>
        )}
      </div>
    </motion.div>
  );
}
