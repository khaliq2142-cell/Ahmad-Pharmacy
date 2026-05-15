import React from 'react';

const TotalsPanel: React.FC<{ grossTotal: number; discount: number; netTotal: number }> = ({ grossTotal, discount, netTotal }) => {
    return (
        <div className="totals-panel">
            <h3>Totals</h3>
            <div className="total-item">
                <span>Gross Total:</span>
                <span>{grossTotal.toFixed(2)}</span>
            </div>
            <div className="total-item">
                <span>Discount:</span>
                <span>{discount.toFixed(2)}</span>
            </div>
            <div className="total-item">
                <span>Net Total:</span>
                <span>{netTotal.toFixed(2)}</span>
            </div>
        </div>
    );
};

export default TotalsPanel;