import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { hasAuthToken } from '../services/apiClient.js';
import AdminLayout from '../layouts/AdminLayout.jsx';
import CustomerLayout from '../layouts/CustomerLayout.jsx';
import Dashboard from '../pages/admin/Dashboard.jsx';
import CategoryList from '../pages/admin/CategoryList.jsx';
import AddProduct from '../pages/admin/AddProduct.jsx';
import ProductList from '../pages/admin/ProductList.jsx';
import UpdateProduct from '../pages/admin/UpdateProduct.jsx';
import AddCategory from '../pages/admin/AddCategory.jsx';
import AddProductImage from '../pages/admin/AddProductImage.jsx';
import UserSearch from '../pages/admin/UserSearch.jsx';
import UserDetails from '../pages/admin/UserDetails.jsx';
import UserRegistration from '../pages/admin/UserRegistration.jsx';
import Settings from '../pages/admin/Settings.jsx';
import Home from '../pages/customer/Home.jsx';
import Shop from '../pages/customer/Shop.jsx';
import Categories from '../pages/customer/Categories.jsx';
import Cart from '../pages/customer/Cart.jsx';
import Checkout from '../pages/customer/Checkout.jsx';
import MyOrders from '../pages/customer/MyOrders.jsx';
import Account from '../pages/customer/Account.jsx';
import Login from '../pages/customer/Login.jsx';

function RequireAuth() {
  return hasAuthToken() ? <Outlet /> : <Navigate to="/login" replace />;
}

export default function AppRoutes({ cart, addToCart, changeQuantity }) {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="categories" element={<CategoryList />} />
          <Route path="products/new" element={<AddProduct />} />
          <Route path="products" element={<ProductList />} />
          <Route path="products/:id/edit" element={<UpdateProduct />} />
          <Route path="categories/new" element={<AddCategory />} />
          <Route path="products/:id/images" element={<AddProductImage />} />
          <Route path="users" element={<UserSearch />} />
          <Route path="users/:id" element={<UserDetails />} />
          <Route path="users/new" element={<UserRegistration />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route element={<CustomerLayout cartCount={cart.reduce((total, item) => total + item.quantity, 0)} />}>
          <Route path="/" element={<Home addToCart={addToCart} />} />
          <Route path="/shop" element={<Shop addToCart={addToCart} />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/cart" element={<Cart cart={cart} changeQuantity={changeQuantity} />} />
          <Route path="/checkout" element={<Checkout cart={cart} />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/account" element={<Account />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
