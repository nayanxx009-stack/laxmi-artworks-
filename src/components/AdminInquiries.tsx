import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, updateDoc, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Trash2, Mail } from 'lucide-react';
import { motion } from 'motion/react';

export default function AdminInquiries() {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(q, (snapshot) => {
      setInquiries(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this inquiry?')) {
      await deleteDoc(doc(db, 'inquiries', id));
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await updateDoc(doc(db, 'inquiries', id), { status });
  };

  if (loading) {
    return <div className="p-8 text-[#A6A39A] text-sm">Loading inquiries...</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="w-full overflow-x-auto"
    >
      <table className="w-full text-left border-collapse min-w-[800px]">
        <thead>
          <tr className="bg-[#111110] text-[10px] uppercase tracking-[0.2em] text-[#A6A39A] font-semibold border-b border-[#F2EFE6]/12">
            <th className="p-5 pl-6">Customer</th>
            <th className="p-5">Message</th>
            <th className="p-5">Date</th>
            <th className="p-5">Status</th>
            <th className="p-5 pr-6 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F2EFE6]/12 text-sm">
          {inquiries.length === 0 && (
            <tr>
              <td colSpan={5} className="p-10 text-center text-[#A6A39A] text-sm font-light">
                No inquiries found.
              </td>
            </tr>
          )}
          {inquiries.map((inq) => (
            <tr key={inq.id} className="hover:bg-[#111110]/60 transition-colors">
              <td className="p-5 pl-6 align-top">
                <div className="font-medium text-[#F2EFE6] mb-1">{inq.name}</div>
                <a
                  href={`mailto:${inq.email}`}
                  className="text-[#C85A32] hover:underline text-xs flex items-center gap-1.5 mb-1"
                >
                  <Mail size={12} /> {inq.email}
                </a>
                {inq.phone && <div className="text-[#A6A39A] text-xs tabular-nums">{inq.phone}</div>}
              </td>
              <td className="p-5 align-top max-w-xs">
                <p className="text-[#E9E3D5]/85 text-sm font-light whitespace-pre-wrap">
                  {inq.message || 'No message provided'}
                </p>
              </td>
              <td className="p-5 align-top whitespace-nowrap text-[#A6A39A] text-xs tabular-nums">
                {inq.createdAt ? new Date(inq.createdAt).toLocaleString() : 'N/A'}
              </td>
              <td className="p-5 align-top">
                <select
                  value={inq.status || 'New'}
                  onChange={(e) => handleStatusChange(inq.id, e.target.value)}
                  className="bg-[#111110] border border-[#F2EFE6]/12 px-3 py-1.5 text-xs text-[#F2EFE6] focus:border-[#C85A32] outline-none"
                >
                  <option value="New">New</option>
                  <option value="Read">Read</option>
                  <option value="Replied">Replied</option>
                  <option value="Closed">Closed</option>
                </select>
              </td>
              <td className="p-5 pr-6 align-top text-right space-x-2">
                <a
                  href={`mailto:${inq.email}?subject=Reply to your Inquiry&body=Hi ${inq.name},`}
                  className="inline-flex p-2 bg-[#111110] border border-[#F2EFE6]/12 text-[#C85A32] hover:border-[#C85A32] transition-colors"
                  title="Reply via Email"
                >
                  <Mail size={15} />
                </a>
                <button
                  type="button"
                  onClick={() => handleDelete(inq.id)}
                  className="inline-flex p-2 bg-[#111110] border border-[#F2EFE6]/12 text-red-400 hover:border-red-500/60 transition-colors cursor-pointer"
                  title="Delete Inquiry"
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </motion.div>
  );
}
