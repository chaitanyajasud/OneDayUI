import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { hasAuthToken } from '../services/apiClient.js';
import AdminLayout from '../layouts/AdminLayout.jsx';
import CustomerLayout from '../layouts/CustomerLayout.jsx';
import Dashboard from '../pages/admin/Dashboard.jsx';
import PaymentQueue from '../pages/admin/PaymentQueue.jsx';
import OrderListApi from '../pages/admin/OrderListApi.jsx';
import TransactionListApi from '../pages/admin/TransactionListApi.jsx';
import CategoryList from '../pages/admin/CategoryList.jsx';
import CategoryEditorApi from '../pages/admin/CategoryEditorApi.jsx';
import AddProduct from '../pages/admin/AddProduct.jsx';
import ProductList from '../pages/admin/ProductList.jsx';
import UpdateProduct from '../pages/admin/UpdateProduct.jsx';
import AddCategory from '../pages/admin/AddCategory.jsx';
import AddProductImage from '../pages/admin/AddProductImage.jsx';
import AddOrder from '../pages/admin/AddOrder.jsx';
import UserSearch from '../pages/admin/UserSearch.jsx';
import UserDetails from '../pages/admin/UserDetails.jsx';
import UserRegistration from '../pages/admin/UserRegistration.jsx';
import Settings from '../pages/admin/Settings.jsx';
import Home from '../pages/customer/Home.jsx';
import Shop from '../pages/customer/Shop.jsx';
import Categories from '../pages/customer/Categories.jsx';
import Cart from '../pages/customer/Cart.jsx';
import Checkout from '../pages/customer/CheckoutApi.jsx';
import MyOrders from '../pages/customer/MyOrdersApi.jsx';
import Account from '../pages/customer/AccountApi.jsx';
import OrderDetailsApi from '../pages/customer/OrderDetailsApi.jsx';
import TransactionsApi from '../pages/customer/TransactionsApi.jsx';
import Login from '../pages/customer/Login.jsx';
import Register from '../pages/customer/Register.jsx';

function RequireAuth() {
  return hasAuthToken() ? <Outlet /> : <Navigate to="/login" replace />;
}

export default function AppRoutes({ cart, addToCart, changeQuantity, clearCart }) {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="payments" element={<PaymentQueue />} />
          <Route path="orders" element={<OrderListApi />} />
          <Route path="orders/new" element={<AddOrder />} />
          <Route path="orders/:id" element={<OrderDetailsApi />} />
          <Route path="transactions" element={<TransactionListApi />} />
          <Route path="categories" element={<CategoryList />} />
          <Route path="categories/new" element={<CategoryEditorApi />} />
          <Route path="categories/:id/edit" element={<CategoryEditorApi editing />} />
          <Route path="products/new" element={<AddProduct />} />
          <Route path="products" element={<ProductList />} />
          <Route path="products/:id/edit" element={<UpdateProduct />} />
          <Route path="products/:id/images" element={<AddProductImage />} />
          <Route path="users" element={<UserSearch />} />
          <Route path="users/:id" element={<UserDetails />} />
          <Route path="users/new" element={<UserRegistration />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route element={<CustomerLayout cartCount={cart.reduce((total, item) => total + item.quantity, 0)} />}>
          <Route path="/" element={<Home addToCart={addToCart} cart={cart} changeQuantity={changeQuantity} />} />
          <Route path="/shop" element={<Shop addToCart={addToCart} cart={cart} changeQuantity={changeQuantity} />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/cart" element={<Cart cart={cart} changeQuantity={changeQuantity} />} />
          <Route path="/checkout" element={<Checkout cart={cart} clearCart={clearCart} />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/orders/:id" element={<OrderDetailsApi />} />
          <Route path="/transactions" element={<TransactionsApi />} />
          <Route path="/account" element={<Account />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
