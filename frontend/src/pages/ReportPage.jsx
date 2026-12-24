import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import dayjs from "dayjs";
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { DownloadOutlined, FilePdfOutlined, PrinterOutlined, SearchOutlined } from "@ant-design/icons";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getPayments } from "../api/paymentApi.js";
import { getOrders } from "../api/orderApi.js";
import { getList } from "../api/client.js";
import { RESTAURANT_NAME } from "../components/BrandLogo.jsx";
import ReceiptPreviewModal from "../components/ReceiptPreviewModal.jsx";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const ORDER_STATUS_COLORS = {
  Pending: "orange",
  Preparing: "blue",
  Ready: "purple",
  Completed: "green",
  Cancelled: "red",
};

const PERIOD_FORMATS = {
  year: "YYYY",
  month: "YYYY-MM",
  day: "YYYY-MM-DD",
};

function toPeriodKey(value, mode = "day") {
  if (!value) return "";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(PERIOD_FORMATS[mode] || "YYYY-MM-DD") : "";
}

function matchesDateRange(dateValue, range, mode = "day") {
  if (mode === "all" || !range || (!range[0] && !range[1])) return true;
  const fmt = PERIOD_FORMATS[mode] || "YYYY-MM-DD";
  const key = toPeriodKey(dateValue, mode);
  if (!key) return false;

  const start = range[0] ? range[0].format(fmt) : "";
  const end = range[1] ? range[1].format(fmt) : start;

  if (start && key < start) return false;
  if (end && key > end) return false;
  return true;
}

export default function ReportPage() {
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [periodMode, setPeriodMode] = useState("all");
  const [dateRange, setDateRange] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);
  const pdfIframeRef = useRef(null);

  useEffect(() => {
    Promise.all([
      getOrders({ limit: 10000, sortBy: "id", sortDir: "desc" }),
      getPayments({ limit: 10000, sortBy: "id", sortDir: "desc" }),
    ])
      .then(([orderResult, paymentResult]) => {
        setOrders(getList(orderResult));
        setPayments(getList(paymentResult));
      })
      .catch((err) => {
        const msg = err.message || "Unable to load report data";
        setError(msg);
        message.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  const hasDateFilter = periodMode !== "all" && Boolean(dateRange && (dateRange[0] || dateRange[1]));
  const todayKey = dayjs().format("YYYY-MM-DD");

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      if (payment.payment_status !== "Completed") return false;
      const dateSource = payment.paid_at || payment.created_at;
      if (hasDateFilter) {
        return matchesDateRange(dateSource, dateRange, periodMode);
      }
      return toPeriodKey(dateSource, "day") === todayKey;
    });
  }, [payments, hasDateFilter, dateRange, periodMode, todayKey]);

  const selectedPeriodPaymentsTotal = filteredPayments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  const totalCompletedRevenue = useMemo(
    () =>
      payments
        .filter((payment) => payment.payment_status === "Completed")
        .reduce((total, payment) => total + Number(payment.amount || 0), 0),
    [payments]
  );

  const methodTotals = useMemo(() => {
    const map = {};
    const sourcePayments = hasDateFilter
      ? filteredPayments
      : payments.filter((payment) => payment.payment_status === "Completed");

    sourcePayments.forEach((payment) => {
      const method = payment.payment_method || "Other";
      map[method] = (map[method] || 0) + Number(payment.amount || 0);
    });
    return Object.entries(map);
  }, [payments, filteredPayments, hasDateFilter]);

  const dateFilteredOrders = useMemo(() => {
    if (!hasDateFilter) return orders;
    return orders.filter((order) => matchesDateRange(order.created_at, dateRange, periodMode));
  }, [orders, hasDateFilter, dateRange, periodMode]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return dateFilteredOrders.filter((order) => {
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      const orderId = String(order.id || "");
      const dateKey = toPeriodKey(order.created_at, "day");
      const localeDate = order.created_at
        ? new Date(order.created_at).toLocaleDateString().toLowerCase()
        : "";
      const status = String(order.status || "").toLowerCase();
      const paymentStatus = String(order.payment_status || "").toLowerCase();

      return (
        orderId.includes(query.replace(/^#/, "")) ||
        `#${orderId}`.includes(query) ||
        dateKey.includes(query) ||
        localeDate.includes(query) ||
        status.includes(query) ||
        paymentStatus.includes(query)
      );
    });
  }, [dateFilteredOrders, statusFilter, search]);

  const dateOrdersCount = useMemo(() => {
    if (hasDateFilter) return dateFilteredOrders.length;
    return orders.filter((order) => toPeriodKey(order.created_at, "day") === todayKey).length;
  }, [orders, dateFilteredOrders, hasDateFilter, todayKey]);

  const selectedLabel = useMemo(() => {
    if (!hasDateFilter) return periodMode === "all" ? "All Orders" : "";
    const fmt = PERIOD_FORMATS[periodMode] || "YYYY-MM-DD";
    const start = dateRange[0]?.format(fmt);
    const end = dateRange[1]?.format(fmt);
    if (start && end && start !== end) return `${start} to ${end}`;
    return start || end || "";
  }, [hasDateFilter, dateRange, periodMode]);

  const buildReportPdf = () => {
    const doc = new jsPDF();
    const periodTitle = selectedLabel || "All Orders";
    const totalSales = filteredOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    const paidSales = filteredOrders
      .filter((o) => o.payment_status === "Paid")
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    doc.setFontSize(16);
    doc.text(`${RESTAURANT_NAME} — Orders Report`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Period: ${periodTitle}`, 14, 25);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 31);
    doc.text(
      `Total Orders: ${filteredOrders.length}   |   Total Amount: $${totalSales.toFixed(2)}   |   Paid: $${paidSales.toFixed(2)}`,
      14,
      37
    );

    autoTable(doc, {
      startY: 43,
      head: [["Order #", "Date", "Table", "Subtotal", "Discount", "Total", "Payment", "Status"]],
      body: filteredOrders.map((order) => [
        `#${order.id}`,
        order.created_at ? new Date(order.created_at).toLocaleDateString() : "—",
        order.table?.table_number ? `Table ${order.table.table_number}` : "—",
        `$${Number(order.subtotal || 0).toFixed(2)}`,
        `$${Number(order.total_discount || 0).toFixed(2)}`,
        `$${Number(order.total_amount || 0).toFixed(2)}`,
        order.payment_status || "—",
        order.status || "—",
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [230, 126, 34] },
    });

    const slug = periodTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return { doc, filename: `orders-report-${slug || "all"}.pdf` };
  };

  const openReportPdfPreview = () => {
    const { doc, filename } = buildReportPdf();
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    setPdfPreview({ url, doc, filename });
  };

  const closeReportPdfPreview = () => {
    if (pdfPreview?.url) {
      URL.revokeObjectURL(pdfPreview.url);
    }
    setPdfPreview(null);
  };

  const handlePrintPdf = () => {
    const iframeWin = pdfIframeRef.current?.contentWindow;
    if (iframeWin) {
      iframeWin.focus();
      iframeWin.print();
    } else if (pdfPreview?.url) {
      window.open(pdfPreview.url, "_blank");
    }
  };

  const columns = [
    {
      title: "Order",
      dataIndex: "id",
      render: (id) => <Link to={`/orders-group/order/${id}`}>#{id}</Link>,
    },
    {
      title: "Date",
      dataIndex: "created_at",
      render: (date) => (date ? new Date(date).toLocaleDateString() : "—"),
    },
    {
      title: "Table",
      dataIndex: ["table", "table_number"],
      render: (num) => (num ? `Table ${num}` : "—"),
    },
    {
      title: "Subtotal",
      dataIndex: "subtotal",
      render: (value) => `$${Number(value || 0).toFixed(2)}`,
    },
    {
      title: "Discount",
      dataIndex: "total_discount",
      render: (value) => `$${Number(value || 0).toFixed(2)}`,
    },
    {
      title: "Total",
      dataIndex: "total_amount",
      render: (value) => `$${Number(value || 0).toFixed(2)}`,
    },
    {
      title: "Payment",
      dataIndex: "payment_status",
      render: (value) => <Tag color={value === "Paid" ? "green" : "default"}>{value || "—"}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (value) => <Tag color={ORDER_STATUS_COLORS[value] || "default"}>{value}</Tag>,
    },
    {
      title: "Receipt",
      render: (_, record) => (
        <Button
          size="small"
          icon={<PrinterOutlined />}
          onClick={() => setReceiptOrder(record)}
        >
          Print
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            Reports
          </Title>
          {selectedLabel && (
            <Text type="secondary">Showing report results for {selectedLabel}</Text>
          )}
        </div>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search order #, date, status"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <Select
            value={periodMode}
            onChange={(value) => {
              setPeriodMode(value);
              setDateRange(null);
            }}
            style={{ width: 155 }}
            options={[
              { value: "all", label: "Whole Orders" },
              { value: "year", label: "Year to Year" },
              { value: "month", label: "Month to Month" },
              { value: "day", label: "Day to Day" },
            ]}
          />
          {periodMode !== "all" && (
            <RangePicker
              allowClear
              allowEmpty={[true, true]}
              picker={periodMode === "day" ? "date" : periodMode}
              format={PERIOD_FORMATS[periodMode]}
              value={dateRange}
              onChange={(dates) => setDateRange(dates)}
              presets={
                periodMode === "day"
                  ? [
                      { label: "Today", value: [dayjs().startOf("day"), dayjs().endOf("day")] },
                      {
                        label: "Yesterday",
                        value: [dayjs().subtract(1, "day").startOf("day"), dayjs().subtract(1, "day").endOf("day")],
                      },
                      { label: "Last 7 Days", value: [dayjs().subtract(6, "day").startOf("day"), dayjs().endOf("day")] },
                      { label: "This Month", value: [dayjs().startOf("month"), dayjs().endOf("day")] },
                    ]
                  : undefined
              }
            />
          )}
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 170 }}
            options={[
              { value: "all", label: "All Order Statuses" },
              ...Object.keys(ORDER_STATUS_COLORS).map((status) => ({
                value: status,
                label: status,
              })),
            ]}
          />
          <Button
            type="primary"
            icon={<FilePdfOutlined />}
            disabled={loading || filteredOrders.length === 0}
            onClick={openReportPdfPreview}
          >
            Preview / Print PDF
          </Button>
        </Space>
      </div>

      {error && <Alert type="error" message={error} showIcon />}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={
                hasDateFilter ? "Completed Payments (Selected)" : "Today's Completed Payments"
              }
              value={selectedPeriodPaymentsTotal}
              precision={2}
              prefix="$"
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Completed Revenue"
              value={totalCompletedRevenue}
              precision={2}
              prefix="$"
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={hasDateFilter ? "Orders in Selected Date" : "Orders Today"}
              value={dateOrdersCount}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="All Orders" value={orders.length} loading={loading} />
          </Card>
        </Col>
      </Row>

      {methodTotals.length > 0 && (
        <Card
          size="small"
          title={
            hasDateFilter
              ? `Completed Payments by Method (${selectedLabel})`
              : "Completed Payments by Method"
          }
        >
          <Space wrap size="middle">
            {methodTotals.map(([method, total]) => (
              <Tag key={method} color="orange" style={{ padding: "4px 10px", fontSize: 13 }}>
                <Text strong>{method}:</Text> ${total.toFixed(2)}
              </Tag>
            ))}
          </Space>
        </Card>
      )}

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={filteredOrders}
        pagination={{ pageSize: 10 }}
      />

      <ReceiptPreviewModal
        open={!!receiptOrder}
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
      />

      <Modal
        title={`PDF Report Preview — ${selectedLabel || "All Orders"}`}
        open={!!pdfPreview}
        onCancel={closeReportPdfPreview}
        width={900}
        footer={[
          <Button key="close" onClick={closeReportPdfPreview}>
            Close
          </Button>,
          <Button key="print" icon={<PrinterOutlined />} onClick={handlePrintPdf}>
            Print PDF
          </Button>,
          <Button
            key="download"
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => pdfPreview?.doc?.save(pdfPreview.filename)}
          >
            Download PDF
          </Button>,
        ]}
      >
        {pdfPreview?.url && (
          <iframe
            ref={pdfIframeRef}
            src={pdfPreview.url}
            title="Report PDF Preview"
            style={{ width: "100%", height: "70vh", border: "1px solid #e5e7eb", borderRadius: 6 }}
          />
        )}
      </Modal>
    </div>
  );
}
