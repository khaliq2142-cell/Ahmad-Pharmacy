import React from 'react';

const DataGrid: React.FC = () => {
    const [products, setProducts] = React.useState<any[]>([]);

    const handleRemoveProduct = (index: number) => {
        const newProducts = products.filter((_, i) => i !== index);
        setProducts(newProducts);
    };

    return (
        <div className="data-grid">
            <table>
                <thead>
                    <tr>
                        <th>Product Code</th>
                        <th>Product Name</th>
                        <th>Rate</th>
                        <th>Quantity</th>
                        <th>Discount</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {products.map((product, index) => (
                        <tr key={index}>
                            <td>{product.code}</td>
                            <td>{product.name}</td>
                            <td>{product.rate}</td>
                            <td>{product.quantity}</td>
                            <td>{product.discount}</td>
                            <td>
                                <button onClick={() => handleRemoveProduct(index)}>Remove</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default DataGrid;