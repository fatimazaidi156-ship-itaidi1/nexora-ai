import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
      <div className="text-5xl mb-4">🤔</div>
      <h1 className="text-xl font-semibold mb-2">Page not found</h1>
      <p className="text-gray-500 mb-6">The page you're looking for doesn't exist.</p>
      <Link href="/" className="bg-gray-900 text-white rounded-lg px-4 py-2 text-sm hover:bg-gray-800">
        Back to home
      </Link>
    </div>
  );
}
