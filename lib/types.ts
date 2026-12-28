export type SystemRole = "ADMIN" | "STAFF" | "CUSTOMER";

export type ProductionRole =
  | "MANAGER"
  | "DESIGNER"
  | "CUTTER"
  | "PRINTING OPERATOR"
  | "HEAT_PRESS OPERATOR"
  | "SEWING";

export type OrderStatus =
  | "APPROVED"
  | "MOCK_UP"
  | "TEST_PRINTING"
  | "NAMING_SIZING"
  | "MASS_PRINTING"
  | "HEAT_PRESSING"
  | "CUTTING"
  | "SEWING"
  | "PACKAGING"
  | "DELIVERY"
  | "FINISHED"
  | "CANCELLED";

export type DeliveryType = "PICKUP" | "DELIVERY";

export type OrderRecord = {
  order_id: number;
  customer_id: number | null;
  created_by_id: number;
  customer_name: string;
  order_date: string | Date;
  status: OrderStatus;
  approval_stage: number;
  accepted_by_id: number | null;
  accepted_by_role: ProductionRole | null;
  accepted_by_name?: string | null;
  is_started: boolean;
  stage_ready: boolean;
  required_role: ProductionRole | null;
  total_amount: string | number;
  delivery_type: DeliveryType;
  delivery_address: string | null;
  payment_status: string;
  notes: string | null;
  created_at: string | Date;
  updated_at: string | Date;
  customer_email?: string | null;
  customer_address?: string | null;
};

export type CustomerOrderCard = {
  order_id: number;
  customer_name: string;
  status: OrderStatus;
  required_role: ProductionRole | null;
  accepted_by_id: number | null;
  accepted_by_role: ProductionRole | null;
  accepted_by_name: string | null;
  is_started: boolean;
  stage_ready: boolean;
  total_amount: string | number;
  delivery_type: DeliveryType;
  notes: string | null;
  order_date: string | Date;
  image_url: string | null;
  item_summary: string;
};

export type HistoryRecord = {
  history_id: number;
  order_id: number;
  status: OrderStatus;
  changed_by_id: number;
  role_used: ProductionRole | null;
  remarks: string | null;
  changed_at: string | Date;
  changed_by_name?: string | null;
};

export type ProductRecord = {
  product_id: number;
  product_name: string;
  category: string;
  base_price: string | number;
  description: string | null;
  is_active: boolean;
  created_at: string | Date;
};

export type FabricRecord = {
  fabric_id: number;
  fabric_name: string;
  gsm: number | null;
  created_at: string | Date;
};

export type AccountRecord = {
  user_id: number;
  name: string;
  email: string;
  role: SystemRole;
  is_active: boolean;
  created_at: string | Date;
  roles: ProductionRole[];
};

export type ActionResult = {
  success?: boolean;
  error?: string;
};

export type CustomerPollOrder = CustomerOrderCard & {
  created_by_id?: number;
  history: HistoryRecord[];
  latest_image_url: string | null;
  pending_review: boolean;
  customer_approved: boolean;
  customer_rejected: boolean;
  reject_comment: string | null;
};

export type StaffOrderedItem = OrderRecord & {
  design_url: string | null;
  latest_image_url: string | null;
  customer_user_id?: number | null;
};

export type AdminOrderItem = OrderRecord & {
  design_url: string | null;
  latest_image_url: string | null;
  history: HistoryRecord[];
};

export type StaffAcceptedOrder = OrderRecord & {
  history: HistoryRecord[];
  latest_image_url: string | null;
  pending_review: boolean;
  customer_approved: boolean;
  customer_rejected: boolean;
  reject_comment: string | null;
  customer_user_id?: number | null;
};

export type MessageRecord = {
  message_id: number;
  order_id: number | null;
  sender_id: number;
  receiver_id: number;
  sender_name?: string | null;
  body: string;
  attachment_url: string | null;
  is_read: boolean;
  created_at: string | Date;
};

export type ChatManager = {
  user_id: number;
  name: string;
  role: string;
};

export type CustomerNotification = {
  id: number;
  order_id: number;
  status: OrderStatus;
  title: string;
  message: string;
  created_at: string | Date;
};
