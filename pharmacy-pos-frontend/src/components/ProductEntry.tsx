import React, { useState } from 'react';

const ProductEntry: React.FC = () => {
    const [productCode, setProductCode] = useState('');
    const [productName, setProductName] = useState('');
    const [rate, setRate] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [discount, setDiscount] = useState(0);

    const handleAddProduct = () => {
        // Logic to add product to the data grid
    };

    return (
        <div className="product-entry">
            <h2>Product Entry</h2>
            <div className="input-group">
                <label>Product Code:</label>
                <input 
                    type="text" 
                    value={productCode} 
                    onChange={(e) => setProductCode(e.target.value)} 
                />
            </div>
            <div className="input-group">
                <label>Product Name:</label>
                <input 
                    type="text" 
                    value={productName} 
                    onChange={(e) => setProductName(e.target.value)} 
                />
            </div>
            <div className="input-group">
                <label>Rate:</label>
                <input 
                    type="number" 
                    value={rate} 
                    onChange={(e) => setRate(Number(e.target.value))} 
                />
            </div>
            <div className="input-group">
                <label>Quantity:</label>
                <input 
                    type="number" 
                    value={quantity} 
                    onChange={(e) => setQuantity(Number(e.target.value))} 
                />
            </div>
            <div className="input-group">
                <label>Discount:</label>
                <input 
                    type="number" 
                    value={discount} 
                    onChange={(e) => setDiscount(Number(e.target.value))} 
                />
            </div>
            <button onClick={handleAddProduct}>Add Product</button>
        </div>
    );
};

export default ProductEntry;