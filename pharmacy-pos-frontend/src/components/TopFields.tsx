import React from 'react';

const TopFields: React.FC = () => {
    return (
        <div className="top-fields">
            <div className="field">
                <label htmlFor="salesperson">Salesperson:</label>
                <input type="text" id="salesperson" />
            </div>
            <div className="field">
                <label htmlFor="customer">Customer:</label>
                <input type="text" id="customer" />
            </div>
            <div className="field">
                <label htmlFor="receipt-number">Receipt Number:</label>
                <input type="text" id="receipt-number" />
            </div>
            <div className="field">
                <label htmlFor="date-time">Date/Time:</label>
                <input type="datetime-local" id="date-time" />
            </div>
        </div>
    );
};

export default TopFields;