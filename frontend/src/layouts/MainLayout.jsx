import { useEffect, useState } from "react";
import { Outlet, useLocation, Link, Navigate } from "react-router";
import { Layout, Typography, Breadcrumb, Avatar, Tag } from "antd";
import { UserOutlined } from "@ant-design/icons";
import Navigation from "../components/Navigation.jsx";
import BrandLogo, { RESTAURANT_NAME } from "../components/BrandLogo.jsx";

const { Header, Content, Sider } = Layout;
const { Text } = Typography;

function readAuthUser() {
  try {
    const raw = localStorage.getItem("auth_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [authUser, setAuthUser] = useState(readAuthUser);
  const location = useLocation();
  const hasToken = Boolean(localStorage.getItem("auth_token"));

  useEffect(() => {
    const handleUserUpdated = () => setAuthUser(readAuthUser());
    window.addEventListener("auth-user-updated", handleUserUpdated);
    window.addEventListener("storage", handleUserUpdated);
    return () => {
      window.removeEventListener("auth-user-updated", handleUserUpdated);
      window.removeEventListener("storage", handleUserUpdated);
    };
  }, []);

  if (!hasToken) {
    return <Navigate to="/" replace />;
  }

  const breadcrumbMap = {
    "/": ["Dashboard"],
    "/dashboard": ["Dashboard"],
    "/orders-group": ["Orders"],
    "/orders-group/order": ["Orders"],
    "/orders-group/order/create": ["Orders", "Create Order"],
    "/table": ["Tables"],
    "/menu": ["Menu"],
    "/category": ["Categories"],
    "/report": ["Reports"],
    "/profile": ["User Profile"],
  };

  const orderDetailMatch = location.pathname.match(/^\/orders-group\/order\/([^/]+)$/);
  const currentBreadcrumbs =
    breadcrumbMap[location.pathname] ||
    (orderDetailMatch ? ["Orders", `Order #${orderDetailMatch[1]}`] : ["Overview"]);

  const breadcrumbItems = [
    { title: <Link to="/dashboard">{RESTAURANT_NAME}</Link> },
    ...currentBreadcrumbs.map((crumb, index) => ({
      title:
        index === currentBreadcrumbs.length - 1 ? crumb : <Text>{crumb}</Text>,
    })),
  ];

  const isMenuPage = location.pathname === "/menu";

  return (
    <Layout style={{ height: "100vh", overflow: "hidden" }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={220}
        style={{ background: "#001529", height: "100vh", overflowY: "auto" }}
      >
        <Navigation isCollapsed={collapsed} />
      </Sider>

      <Layout style={{ height: "100vh", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <Header
          style={{
            padding: "0 24px",
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #e8e8e8",
            height: 56,
            lineHeight: "56px",
            flexShrink: 0,
          }}
        >
          <div
            className="window-controls"
            aria-hidden="true"
            style={{ display: "flex", gap: 8, alignItems: "center" }}
          >
            <span className="window-dot red" />
            <span className="window-dot yellow" />
            <span className="window-dot green" />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Link
              to="/profile"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                textDecoration: "none",
                color: "#1f2937",
                padding: "4px 10px",
                borderRadius: 999,
                background: "#f8fafc",
                border: "1px solid #e5e7eb",
                lineHeight: 1.2,
              }}
            >
              <Avatar size={24} icon={<UserOutlined />} style={{ backgroundColor: "#E67E22" }} />
              <span style={{ fontSize: 13, fontWeight: 500 }}>
                {authUser?.name || "User Profile"}
              </span>
              {authUser?.role && (
                <Tag color={authUser.role === "admin" ? "volcano" : "blue"} style={{ marginInlineEnd: 0 }}>
                  {authUser.role}
                </Tag>
              )}
            </Link>
            <BrandLogo size={28} layout="horizontal" />
          </div>
        </Header>

        <Content
          style={{
            padding: "24px",
            background: "#f5f5f5",
            flex: 1,
            overflowY: isMenuPage ? "hidden" : "auto",
            display: isMenuPage ? "flex" : undefined,
            flexDirection: isMenuPage ? "column" : undefined,
            minHeight: 0,
          }}
        >
          <Breadcrumb items={breadcrumbItems} style={{ marginBottom: 16, flexShrink: 0 }} />
          <div
            className="content-surface"
            style={{
              padding: 28,
              background: "#ffffff",
              borderRadius: 10,
              minHeight: isMenuPage ? 0 : "calc(100vh - 180px)",
              flex: isMenuPage ? 1 : undefined,
              display: isMenuPage ? "flex" : undefined,
              flexDirection: isMenuPage ? "column" : undefined,
              overflow: isMenuPage ? "hidden" : undefined,
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
            }}
          >
            {/* Outlet is mandatory for React Router layout nesting */}
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

export default MainLayout;
