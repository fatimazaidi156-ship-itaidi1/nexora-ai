export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white border rounded-xl p-5 ${className}`}>{children}</div>;
}

export function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card>
      <div className="text-2xl font-semibold">{value ?? '—'}</div>
      <div className="text-xs text-gray-500 mt-1">{label}</div>
    </Card>
  );
}

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-gray-100 text-gray-700',
  qualifying: 'bg-blue-100 text-blue-700',
  qualified: 'bg-indigo-100 text-indigo-700',
  booked: 'bg-purple-100 text-purple-700',
  won: 'bg-green-100 text-green-700',
  lost: 'bg-red-100 text-red-700',
  disqualified: 'bg-gray-100 text-gray-500',
  in_review: 'bg-yellow-100 text-yellow-700',
  ready: 'bg-green-100 text-green-700',
  processing: 'bg-yellow-100 text-yellow-700',
  pending: 'bg-gray-100 text-gray-600',
  failed: 'bg-red-100 text-red-700',
  connected: 'bg-green-100 text-green-700',
  disconnected: 'bg-gray-100 text-gray-500',
};

export function Badge({ value }: { value: string }) {
  const colorClass = STATUS_COLORS[value] || 'bg-gray-100 text-gray-600';
  return <span className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ${colorClass}`}>{value.replace(/_/g, ' ')}</span>;
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-4">{message}</div>;
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  className = '',
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  type?: 'button' | 'submit';
  className?: string;
  disabled?: boolean;
}) {
  const base = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50';
  const variants: Record<string, string> = {
    primary: 'bg-gray-900 text-white hover:bg-gray-800',
    secondary: 'bg-gray-100 text-gray-800 hover:bg-gray-200',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`w-full border rounded-lg px-3 py-2 text-sm ${props.className || ''}`} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`w-full border rounded-lg px-3 py-2 text-sm ${props.className || ''}`} />;
}
