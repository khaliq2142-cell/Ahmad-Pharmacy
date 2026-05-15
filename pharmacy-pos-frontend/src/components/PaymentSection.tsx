import React, { useState } from 'react';

const PaymentSection: React.FC = () => {
    const [cashInput, setCashInput] = useState<number | ''>('');
    const [totalAmount, setTotalAmount] = useState<number>(0);
    const [change, setChange] = useState<number | ''>('');

    const handleCashInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setCashInput(value === '' ? '' : Number(value));
        calculateChange(value === '' ? '' : Number(value));
    };

    const calculateChange = (cash: number | '') => {
        if (cash !== '' && totalAmount > 0) {
            setChange(cash - totalAmount);
        } else {
            setChange('');
        }
    };

    return (
        <div className="payment-section">
            <h2>Payment Section</h2>
            <div className="payment-fields">
                <label htmlFor="cash-input">Cash:</label>
                <input
                    type="number"
                    id="cash-input"
                    value={cashInput}
                    onChange={handleCashInputChange}
                />
            </div>
            <div className="change-display">
                <label htmlFor="change-output">Change:</label>
                <input
                    type="text"
                    id="change-output"
                    value={change === '' ? '' : change.toFixed(2)}
                    readOnly
                />
            </div>
        </div>
    );
};

export default PaymentSection;