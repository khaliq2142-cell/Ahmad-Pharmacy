# Pharmacy POS Frontend

This project is a Pharmacy Point of Sale (POS) frontend application built with React and TypeScript. It provides a user-friendly interface for managing sales transactions in a pharmacy setting.

## Project Structure

The project is organized into the following main directories and files:

- **public/**
  - `index.html`: The main HTML entry point for the application.

- **src/**
  - **components/**: Contains reusable UI components.
    - `Header.tsx`: Renders the header section displaying the pharmacy name.
    - `TopFields.tsx`: Contains input fields for salesperson, customer, receipt number, and date/time.
    - `ProductEntry.tsx`: UI for entering product details (code, name, rate, quantity, discount).
    - `DataGrid.tsx`: Displays a dynamic data grid for listing products in the transaction.
    - `TotalsPanel.tsx`: Shows the right-side totals panel (gross total, discount, net total).
    - `PaymentSection.tsx`: Contains the bottom payment section for cash input and change calculation.
  
  - **pages/**: Contains page components.
    - `SalesDashboard.tsx`: The main dashboard for sales, integrating all components.

  - **styles/**: Contains CSS files for styling the application.
    - `App.css`: Global styles for layout and typography.
    - `layout.css`: Specific styles for component layout and alignment.

  - `App.tsx`: The main application component that sets up the React app.
  - `main.tsx`: The entry point for the React application.
  - **types/**: Contains TypeScript types and interfaces.
    - `index.ts`: Exports types used throughout the application.

- `package.json`: Configuration file for npm, listing dependencies and scripts.
- `tsconfig.json`: TypeScript configuration file specifying compiler options.
- `vite.config.ts`: Configuration for Vite, specifying build and development settings.
- `README.md`: Documentation for the project.

## Setup Instructions

1. **Clone the repository**:
   ```
   git clone <repository-url>
   cd pharmacy-pos-frontend
   ```

2. **Install dependencies**:
   ```
   npm install
   ```

3. **Run the application**:
   ```
   npm run dev
   ```

4. **Open your browser** and navigate to `http://localhost:3000` to view the application.

## Usage Guidelines

- Use the top fields to enter salesperson, customer, receipt number, and date/time.
- Enter product details in the product entry section.
- The data grid will dynamically update as products are added.
- The totals panel will display the gross total, discount, and net total.
- Complete the transaction in the payment section.

## Contributing

Contributions are welcome! Please open an issue or submit a pull request for any enhancements or bug fixes.