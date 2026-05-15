import React, { useState, useEffect, useCallback } from 'react';
import TopMenuBar from './components/TopMenuBar';
import Dashboard from './components/Dashboard';
import PharmacyPOS from './components/PharmacyPOS';
import './styles/App.css';

const App: React.FC = () => {
    const [activeView, setActiveView] = useState<string>('dashboard');

    const handleNavigate = useCallback((view: string) => {
        setActiveView(view);
    }, []);

    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (activeView === 'pos' || activeView === 'grn') return;
            const map: Record<string, string> = {
                F1: 'dashboard',
                F2: 'medicines',
                F3: 'addstock',
                F4: 'grn',
                F5: 'pos',
                F6: 'users',
                F7: 'suppliers',
                F8: 'reports',
            };
            if (map[e.key]) {
                e.preventDefault();
                setActiveView(map[e.key]);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [activeView]);

    const renderMain = () => {
        switch (activeView) {
            case 'pos':
                return <PharmacyPOS initialMode="POS" />;
            case 'grn':
                return <PharmacyPOS initialMode="GRN" />;
            case 'dashboard':
            default:
                return <Dashboard onNavigate={handleNavigate} />;
        }
    };

    return (
        <div className="h-screen flex flex-col overflow-hidden">
            <TopMenuBar onNavigate={handleNavigate} />
            <div className="flex-1 flex flex-col overflow-hidden">
                {renderMain()}
            </div>
        </div>
    );
};

export default App;