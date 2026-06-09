interface PageHeaderProps {
  title: string;
  subtitle: string;
  className?: string;
}

export const PageHeader = ({ title, subtitle, className }: PageHeaderProps) => {
  return (
    <div className={className}>
      <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">{title}</h1>
      <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">{subtitle}</p>
    </div>
  );
};
