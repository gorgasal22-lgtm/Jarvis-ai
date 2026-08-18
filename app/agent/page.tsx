'use client';

import { useRouter } from 'next/navigation';

export default function AgentPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4">
      <div className="absolute top-0 w-full p-6 text-center border-b border-gray-800">
        <h1 className="text-2xl font-bold tracking-widest">
          JARVIS <span className="text-red-600">A.I</span>
        </h1>
      </div>

      <div className="flex flex-col items-center gap-6 mt-20">
        <div className="text-6xl">🤖</div>
        <h2 className="text-xl text-red-500 font-semibold">AGENT MODE ACTIVE</h2>
        <p className="text-gray-400 text-sm">აგენტის ინტერფეისი მზადდება...</p>
        
        <button 
          onClick={() => router.back()}
          className="mt-8 px-6 py-3 bg-gray-800 hover:bg-gray-700 rounded-full border border-gray-600 transition-all"
        >
          ← Back to Chat
        </button>
      </div>
    </div>
  );
}

