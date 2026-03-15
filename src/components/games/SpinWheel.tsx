import React, { useState, useRef } from 'react';
import { motion, useAnimation } from 'motion/react';
import { Coins, RotateCw } from 'lucide-react';

interface SpinWheelProps {
  onWin: (reward: number) => void;
  balance: number;
  showNotification: (message: string, type?: 'success' | 'error') => void;
}

const SpinWheel: React.FC<SpinWheelProps> = ({ onWin, balance, showNotification }) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const controls = useAnimation();
  const wheelRef = useRef<HTMLDivElement>(null);

  const segments = [
    { label: '0', color: '#1E293B', reward: 0 },
    { label: '10', color: '#6366F1', reward: 10 },
    { label: '50', color: '#8B5CF6', reward: 50 },
    { label: '0', color: '#1E293B', reward: 0 },
    { label: '100', color: '#EC4899', reward: 100 },
    { label: '10', color: '#6366F1', reward: 10 },
    { label: '25', color: '#10B981', reward: 25 },
    { label: '0', color: '#1E293B', reward: 0 },
  ];

  const spin = async () => {
    if (isSpinning || balance < 10) return;
    setIsSpinning(true);
    setResult(null);

    try {
      const res = await fetch('/api/games/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: localStorage.getItem('telex_user_id') }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error);
      }

      const segmentAngle = 360 / segments.length;
      const targetRotation = 360 * 5 + (360 - (data.winningIndex * segmentAngle)) - (segmentAngle / 2);

      await controls.start({
        rotate: targetRotation,
        transition: { duration: 4, ease: "easeOut" }
      });

      setResult(data.reward);
      onWin(data.reward); // Parent handles refresh
      if (data.reward > 0) {
        showNotification(`Won ${data.reward} TLX!`, 'success');
      }
    } catch (err: any) {
      console.error('Spin failed', err);
      showNotification(err.message || 'Spin failed', 'error');
    } finally {
      setIsSpinning(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8 p-8 glass rounded-3xl border border-white/10 max-w-md mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-display font-bold mb-2">Spin & Win</h2>
        <p className="text-white/60">Cost: 10 TLX per spin</p>
      </div>

      <div className="relative w-64 h-64">
        {/* Pointer */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center">
          <div className="w-4 h-4 bg-white rotate-45 rounded-sm shadow-lg" />
        </div>

        <motion.div
          animate={controls}
          className="w-full h-full rounded-full border-4 border-white/20 overflow-hidden relative shadow-2xl shadow-primary/20"
          style={{ transformOrigin: 'center' }}
        >
          {segments.map((s, i) => (
            <div
              key={i}
              className="absolute top-0 left-1/2 w-1/2 h-1/2 origin-bottom-left"
              style={{
                backgroundColor: s.color,
                transform: `rotate(${i * (360 / segments.length)}deg) skewY(-45deg)`,
                border: '1px solid rgba(255,255,255,0.1)'
              }}
            >
              <div 
                className="absolute text-white font-black text-sm md:text-lg"
                style={{ 
                  transform: `skewY(45deg) rotate(22.5deg) translateY(-80px)`,
                  transformOrigin: 'center',
                  width: '40px',
                  textAlign: 'center',
                  textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                  left: '-20px', // Center the 40px width on the origin
                  bottom: '0'
                }}
              >
                {s.label}
              </div>
            </div>
          ))}
        </motion.div>
      </div>

      <div className="flex flex-col items-center gap-4 w-full">
        <button
          onClick={spin}
          disabled={isSpinning || balance < 10}
          className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
            isSpinning || balance < 10
              ? 'bg-white/5 text-white/20 cursor-not-allowed'
              : 'gradient-bg shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]'
          }`}
        >
          <RotateCw className={isSpinning ? 'animate-spin' : ''} size={20} />
          {isSpinning ? 'Spinning...' : 'Spin for 10 TLX'}
        </button>

        {result !== null && (
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`flex items-center gap-2 font-bold text-2xl ${result > 0 ? 'text-accent' : 'text-white/40'}`}
          >
            {result > 0 ? (
              <>
                <Coins size={24} />
                <span>Won {result} TLX!</span>
              </>
            ) : (
              <span>Better luck next time!</span>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default SpinWheel;
