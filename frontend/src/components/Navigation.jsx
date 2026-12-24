import { useLocation, useNavigate } from "react-router";
import { Menu } from "antd";
import BrandLogo from "./BrandLogo.jsx";
import {
  HomeOutlined,
  PlusCircleOutlined,
  TableOutlined,
  CoffeeOutlined,
  AppstoreOutlined,
  BarChartOutlined,
  LogoutOutlined,
  UserOutlined,
} from "@ant-design/icons";

function Navigation({ isCollapsed }) {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { key: "/dashboard", icon: <HomeOutlined />, label: "Dashboard" },
    { key: "/orders-group/order", icon: <PlusCircleOutlined />, label: "Orders" },
    { key: "/table", icon: <TableOutlined />, label: "Tables" },
    { key: "/menu", icon: <CoffeeOutlined />, label: "Menu" },
    { key: "/category", icon: <AppstoreOutlined />, label: "Categories" },
    { key: "/report", icon: <BarChartOutlined />, label: "Reports" },
    { key: "/profile", icon: <UserOutlined />, label: "User Profile" },
    { key: "logout", icon: <LogoutOutlined />, label: "Log Out", danger: true },
  ];

  const activeKey =
    location.pathname.startsWith("/orders-group")
      ? "/orders-group/order"
      : location.pathname;

  const handleMenuClick = ({ key }) => {
    if (key === "logout") {
      const token = localStorage.getItem("auth_token");
      if (token) fetch(`${(import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "")}/logout`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      }).catch(() => {});
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
      navigate("/");
      return;
    }
    if (key.startsWith("/")) navigate(key); 
  };

  return (
    <div className="nav-container">
      <div
        className="brand"
        onClick={() => navigate("/dashboard")}
        style={{
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: isCollapsed ? "center" : "flex-start",
          padding: isCollapsed ? "14px 8px" : "14px 16px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          marginBottom: 8,
        }}
      >
        <BrandLogo size={36} showName={!isCollapsed} layout="sidebar" dark />
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[activeKey]}
        items={menuItems}
        onClick={handleMenuClick}
        style={{ borderRight: 0, background: "transparent" }}
      />
    </div>
  );
}

export default Navigation;
