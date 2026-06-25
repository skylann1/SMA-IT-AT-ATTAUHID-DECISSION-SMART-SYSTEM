interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: string;
  color?: "blue" | "purple" | "green" | "orange" | "red";
}

const colorMap = {
  blue:   "from-blue-500/20 to-blue-600/10 border-blue-500/30 text-blue-400",
  purple: "from-purple-500/20 to-purple-600/10 border-purple-500/30 text-purple-400",
  green:  "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-400",
  orange: "from-orange-500/20 to-orange-600/10 border-orange-500/30 text-orange-400",
  red:    "from-rose-500/20 to-rose-600/10 border-rose-500/30 text-rose-400",
};

export default function StatCard({ title, value, subtitle, icon, color = "blue" }: StatCardProps) {
  return (
    <div className={`glass-card p-5 border bg-gradient-to-br ${colorMap[color]} flex items-center gap-4`}>
      <div className={`text-3xl w-12 h-12 flex items-center justify-center rounded-xl bg-slate-50 border border-slate-100`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-slate-500 font-medium">{title}</p>
        <p className="text-2xl font-extrabold text-slate-800">{value}</p>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
