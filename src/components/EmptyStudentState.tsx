import React from 'react';
import { Users } from 'lucide-react';

interface EmptyStudentStateProps {
  title?: string;
  description?: string;
}

export const EmptyStudentState: React.FC<EmptyStudentStateProps> = ({
  title = 'Belum Ada Data Siswa Terdaftar',
  description = 'Data master siswa masih kosong (0 siswa). Admin dapat menambahkan siswa baru atau mengimpor CSV/Excel melalui menu Data Master.',
}) => {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center max-w-xl mx-auto my-8 shadow-xs">
      <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
        <Users className="w-6 h-6" />
      </div>
      <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
    </div>
  );
};
