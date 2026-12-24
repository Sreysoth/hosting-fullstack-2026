import { Card, Typography, Tag } from "antd";

const { Title } = Typography;

const TableCard = ({ table, onClick, getStatusColor }) => {
  const isAvailable = table.status === "available";
  return (
    <Card
      hoverable
      onClick={() => onClick(table)}
      style={{
        textAlign: "center",
        cursor: "pointer",
        borderColor: isAvailable ? "#bbf7d0" : "#fca5a5",
        backgroundColor: isAvailable ? "#ffffff" : "#fef2f2",
      }}
    >
      <Title level={4} style={{ color: isAvailable ? undefined : "#dc2626" }}>
        TABLE {table.table_number}
      </Title>
      <p>{table.capacity} Seats</p>
      <Tag color={getStatusColor(table.status)}>{table.status}</Tag>
    </Card>
  );
};

export default TableCard;
