import React, { useState, useEffect } from 'react';

interface DashboardProps {
  onNavigate: (view: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* ====== MAIN GRADIENT AREA (matches Candela exactly) ====== */}
      <div
        className="flex-1 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #b39ddb 0%, #e0c3fc 18%, #c5cae9 30%, #b2ebf2 50%, #b2dfdb 65%, #c8e6c9 80%, #e8f5e9 100%)',
        }}
      >
        {/* Animated floating orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute w-[300px] h-[300px] rounded-full opacity-20 animate-pulse"
            style={{ background: 'radial-gradient(circle, #ce93d8, transparent)', top: '60%', left: '-5%', animationDuration: '4s' }} />
          <div className="absolute w-[400px] h-[400px] rounded-full opacity-15 animate-pulse"
            style={{ background: 'radial-gradient(circle, #80deea, transparent)', top: '10%', left: '30%', animationDuration: '6s' }} />
          <div className="absolute w-[350px] h-[350px] rounded-full opacity-15 animate-pulse"
            style={{ background: 'radial-gradient(circle, #a5d6a7, transparent)', top: '20%', right: '-5%', animationDuration: '5s' }} />
          <div className="absolute w-[200px] h-[200px] rounded-full opacity-10 animate-bounce"
            style={{ background: 'radial-gradient(circle, #fff9c4, transparent)', bottom: '20%', right: '20%', animationDuration: '8s' }} />
        </div>

        {/* Center animated clock / branding */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center animate-fade-in">
            <div className="text-[42px] font-black text-white/30 tracking-widest leading-tight drop-shadow-lg"
              style={{ textShadow: '0 2px 20px rgba(255,255,255,0.3)' }}>
              {clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-[14px] font-bold text-white/25 tracking-[0.3em] mt-1 uppercase">
              Ahmad Wellness Pharmacy
            </div>
            <div className="text-[10px] text-white/20 mt-1 tracking-[0.2em]">
              {clock.toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
