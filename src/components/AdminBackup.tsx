import React, { useState } from 'react';
import { Download, Upload, Database, CheckCircle2 } from 'lucide-react';
import { collection, getDocs, setDoc, doc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { db } from '../lib/firebase';

export default function AdminBackup() {
  const [status, setStatus] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  const collectionsToBackup = ['orders', 'users', 'reviews', 'subscribers', 'gallery'];

  const handleBackup = async () => {
    setIsProcessing(true);
    setStatus('Gathering data...');
    try {
      const backupData: any = {};
      for (const colName of collectionsToBackup) {
        setStatus(`Fetching ${colName}...`);
        const snapshot = await getDocs(collection(db, colName));
        backupData[colName] = [];
        snapshot.forEach((docSnap) => {
          backupData[colName].push({ id: docSnap.id, ...docSnap.data() });
        });
      }

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `laxmi_artworks_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setStatus('Backup downloaded successfully!');
    } catch (err: any) {
      console.error(err);
      setStatus(`Error: ${err.message}`);
    }
    setIsProcessing(false);
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm('WARNING: Restoring will overwrite existing documents with the same IDs. Are you sure?')) {
      e.target.value = '';
      return;
    }

    setIsProcessing(true);
    setStatus('Reading file...');
    try {
      const text = await file.text();
      const data = JSON.parse(text);

      for (const colName of collectionsToBackup) {
        if (data[colName] && Array.isArray(data[colName])) {
          setStatus(`Restoring ${colName} (${data[colName].length} items)...`);
          for (const item of data[colName]) {
            const { id, ...docData } = item;
            if (id) {
              await setDoc(doc(db, colName, id), docData, { merge: true });
            }
          }
        }
      }
      setStatus('Restore completed successfully!');
    } catch (err: any) {
      console.error(err);
      setStatus(`Restore failed: ${err.message}`);
    }
    e.target.value = '';
    setIsProcessing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="p-6 sm:p-10 text-[#F2EFE6] space-y-8 max-w-2xl mx-auto"
    >
      <div className="text-center mb-8">
        <div className="w-14 h-14 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center mx-auto mb-4 text-[#C85A32]">
          <Database size={26} strokeWidth={1.5} />
        </div>
        <h2 className="text-3xl font-display font-medium text-[#F2EFE6] mb-2">
          System <span className="italic text-[#E9E3D5]">Backup</span>
        </h2>
        <p className="text-[#A6A39A] text-sm font-light">
          Download a full JSON snapshot of your database or restore from a previous backup.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <button
          type="button"
          onClick={handleBackup}
          disabled={isProcessing}
          className="bg-[#111110] border border-[#F2EFE6]/12 hover:border-[#C85A32] p-8 flex flex-col items-center justify-center gap-4 transition-colors group disabled:opacity-50 cursor-pointer"
        >
          <div className="w-12 h-12 bg-[#191917] border border-[#F2EFE6]/12 flex items-center justify-center text-[#C85A32] group-hover:bg-[#C85A32] group-hover:text-[#F2EFE6] transition-colors">
            <Download size={20} strokeWidth={1.6} />
          </div>
          <div className="text-center">
            <h3 className="font-semibold uppercase tracking-[0.16em] text-xs text-[#F2EFE6] mb-1">
              Download Backup
            </h3>
            <p className="text-xs text-[#A6A39A] font-light">Save data as JSON</p>
          </div>
        </button>

        <label
          className={`bg-[#111110] border border-[#F2EFE6]/12 hover:border-[#E9E3D5]/50 p-8 flex flex-col items-center justify-center gap-4 transition-colors group ${
            isProcessing ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <div className="w-12 h-12 bg-[#191917] border border-[#F2EFE6]/12 flex items-center justify-center text-[#E9E3D5] group-hover:bg-[#E9E3D5] group-hover:text-[#111110] transition-colors">
            <Upload size={20} strokeWidth={1.6} />
          </div>
          <div className="text-center">
            <h3 className="font-semibold uppercase tracking-[0.16em] text-xs text-[#F2EFE6] mb-1">
              Restore Backup
            </h3>
            <p className="text-xs text-[#A6A39A] font-light">Upload JSON file</p>
          </div>
          <input type="file" accept=".json" onChange={handleRestore} disabled={isProcessing} className="hidden" />
        </label>
      </div>

      {status && (
        <div className="bg-[#111110] p-4 border border-[#F2EFE6]/12 text-center flex items-center justify-center gap-3">
          {status.includes('success') ? (
            <CheckCircle2 className="text-emerald-400" size={18} />
          ) : (
            <div className="w-4 h-4 border-2 border-[#F2EFE6]/12 border-t-[#C85A32] rounded-full animate-spin" />
          )}
          <span className="text-xs text-[#E9E3D5] font-medium">{status}</span>
        </div>
      )}
    </motion.div>
  );
}
