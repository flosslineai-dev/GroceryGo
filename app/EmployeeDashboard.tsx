import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { supabase } from "@/supabaseClient";
import EmployeeNavigationBar from "@/components/EmployeeNavigationBar";
import { Toast, useToast } from "../hooks/use-toast";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "expo-router";

interface Order {
  id: string;
  orderNumber: string;
  itemCount: number;
  time: string;
  status: "assigned" | "available" | "completed";
}

const EmployeeDashboard: React.FC = () => {
  const router = useRouter();
  const [assignedOrders, setAssignedOrders] = useState(0);
  const [completedToday, setCompletedToday] = useState(0);
  const [activeFilter, setActiveFilter] = useState<"available" | "all">("available");
  const [orders, setOrders] = useState<Order[]>([]);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showStatusDialog, setShowStatusDialog] = useState(false);  const { ToastContainer } = useToast();

  useEffect(() => {
    fetchUserData();
    fetchOrders();
  }, []);

  const fetchUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserEmail(user.email || "");
        
        const { data: profile } = await supabase
          .from("profiles")
          .select("first_name, last_name")
          .eq("id", user.id)
          .single();
        
        if (profile?.first_name) {
          const fullName = profile.last_name 
            ? `${profile.first_name} ${profile.last_name}`.trim()
            : profile.first_name;
          setUserName(fullName);
        } else {
          // Fallback to email if no name exists
          setUserName(user.email || "Employee");
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setUserName(userEmail || "Employee");
    }
  };

  const fetchOrders = async () => {
    try {
      // Fetch today's orders
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const { data: ordersData, error } = await supabase
        .from("orders")
        .select(`
          id,
          order_number,
          status,
          created_at,
          order_items (quantity)
        `)
        .gte("created_at", startOfDay.toISOString())
        .lte("created_at", endOfDay.toISOString());

      if (error) {
        console.error("Error fetching orders:", error);
        // Keep existing orders if fetch fails
        return;
      }

      // Process orders data
      const processedOrders = ordersData?.map((order: any) => ({
        id: order.id,
        orderNumber: order.order_number,
        itemCount: order.order_items?.reduce((sum: number, item: any) => sum + item.quantity, 0) || 0,
        time: new Date(order.created_at).toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: true 
        }),
        status: order.status === "In Progress" ? "assigned" :
                order.status === "Ready for Pickup" ? "available" :
                order.status === "Pending" ? "available" : "completed",
      })) || [];

      // Only update if we have data, otherwise keep existing
      setOrders(processedOrders);
      setAssignedOrders(processedOrders.filter(o => o.status === "assigned").length);
      setCompletedToday(processedOrders.filter(o => o.status === "completed").length);
    } catch (error) {
      console.error("Error fetching orders:", error);
      // Keep existing data on error
    }
  };


  const handleTakeOrder = (orderId: string) => {
    Toast.show({
      type: "success",
      text1: "Order taken successfully",
    });
    // Update order status to assigned
    setOrders(prev => prev.map(order => 
      order.id === orderId ? { ...order, status: "assigned" } : order
    ));
    setAssignedOrders(prev => prev + 1);
  };

const updateOrderStatus = async (newStatus: "assigned" | "available" | "completed") => {
    if (!selectedOrder) return;
    const dbStatus =
      newStatus === "assigned" ? "In Progress" :
      newStatus === "available" ? "Ready for Pickup" : "Completed";

    const { error } = await supabase
      .from("orders")
      .update({ status: dbStatus, updated_at: new Date().toISOString() })
      .eq("id", selectedOrder.id);

    if (error) {
      Toast.show({ type: "error", text1: "Failed to update status." });
      return;
    }

    setOrders(prev => prev.map(o =>
      o.id === selectedOrder.id ? { ...o, status: newStatus } : o
    ));
    setAssignedOrders(prev =>
      newStatus === "assigned" ? prev + 1 :
      selectedOrder.status === "assigned" ? prev - 1 : prev
    );
    Toast.show({ type: "success", text1: `Order marked as ${dbStatus}` });
    setShowStatusDialog(false);
    setSelectedOrder(null);
  };

  const handleLogoutConfirm = async () => {    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        Toast.show({
          type: "error",
          text1: "Failed to logout",
        });
      } else {
        Toast.show({
          type: "success",
          text1: "Logged out successfully",
        });
        // Navigate to login screen after successful logout
        router.replace("/Login");
      }
    } catch (error) {
      console.error("Logout error:", error);
      Toast.show({
        type: "error",
        text1: "Logout failed",
      });
    }
    setShowLogoutDialog(false);
  };

  const filteredOrders = orders.filter(order => {
    if (activeFilter === "all") return true;
    return order.status !== "completed";
  });

  const renderOrderItem = ({ item }: { item: Order }) => (
    <TouchableOpacity
      style={styles.orderItem}
      onPress={() => {
        setSelectedOrder(item);
        setShowStatusDialog(true);
      }}
    >
      <View style={styles.orderLeft}>
        <Feather name="package" size={20} color="#f59e0b" />
        <View style={styles.orderInfo}>
          <Text style={styles.orderNumber}>{item.orderNumber}</Text>
          <Text style={styles.orderDetails}>
            {item.itemCount} items · {item.time}
          </Text>
        </View>
      </View>
      <View style={{
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        backgroundColor:
          item.status === "assigned" ? "#dbeafe" :
          item.status === "available" ? "#fef3c7" : "#dcfce7",
      }}>
        <Text style={{
          fontSize: 12,
          fontWeight: "600",
          color:
            item.status === "assigned" ? "#1d4ed8" :
            item.status === "available" ? "#b45309" : "#15803d",
        }}>
          {item.status === "assigned" ? "In Progress" :
           item.status === "available" ? "Ready for Pickup" : "Completed"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Employee Dashboard</Text>
            <Text style={styles.welcomeText}>Welcome back, {userName}</Text>
          </View>
          <TouchableOpacity style={styles.menuButton}>
            <Feather name="menu" size={24} color="#374151" />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryCards}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Assigned Orders</Text>
            <Text style={styles.summaryNumber}>{assignedOrders}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Completed Today</Text>
            <Text style={styles.summaryNumber}>{completedToday}</Text>
          </View>
        </View>

        {/* Recent Orders */}
        <View style={styles.recentOrders}>
          <Text style={styles.recentOrdersTitle}>Recent Orders</Text>
          
          {/* Filter Tabs */}
          <View style={styles.filterTabs}>
            <TouchableOpacity
              style={[styles.filterTab, activeFilter === "available" && styles.activeFilterTab]}
              onPress={() => setActiveFilter("available")}
            >
              <Text style={[styles.filterTabText, activeFilter === "available" && styles.activeFilterTabText]}>
                Active
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, activeFilter === "all" && styles.activeFilterTab]}
              onPress={() => setActiveFilter("all")}
            >
              <Text style={[styles.filterTabText, activeFilter === "all" && styles.activeFilterTabText]}>
                All
              </Text>
            </TouchableOpacity>
          </View>

          {/* Orders List */}
          <FlatList
            data={filteredOrders}
            renderItem={renderOrderItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            style={styles.ordersList}
          />
        </View>
      </ScrollView>

      {/* Status Update Dialog */}
      <Dialog
        visible={showStatusDialog}
        onClose={() => setShowStatusDialog(false)}
        title={`Update ${selectedOrder?.orderNumber}`}
        content={
          <View style={{ marginTop: 16, gap: 12 }}>
            <Button
              onPress={() => updateOrderStatus("assigned")}
              style={{ backgroundColor: "#2563eb", paddingVertical: 14, borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>In Progress</Text>
            </Button>
            <Button
              onPress={() => updateOrderStatus("available")}
              style={{ backgroundColor: "#d97706", paddingVertical: 14, borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Ready for Pickup</Text>
            </Button>
            <Button
              onPress={() => updateOrderStatus("completed")}
              style={{ backgroundColor: "#16a34a", paddingVertical: 14, borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Completed</Text>
            </Button>
          </View>
        }
        actions={
          <Button
            onPress={() => setShowStatusDialog(false)}
            style={{ paddingVertical: 14, borderRadius: 10, marginTop: 4 }}
          >
            <Text style={{ fontWeight: "600" }}>Cancel</Text>
          </Button>
        }
      />

      {/* Logout Confirmation Dialog */}
      <Dialog
        visible={showLogoutDialog}
        onClose={() => setShowLogoutDialog(false)}
        title="Confirm Logout"
        content={
          <View style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 16, color: "#374151", textAlign: "center" }}>
              Are you sure you want to logout?
            </Text>
          </View>
        }
        actions={
          <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
            <Button
              onPress={() => setShowLogoutDialog(false)}
              style={{
                flex: 1,
                backgroundColor: "#6b7280",
                paddingVertical: 12,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "white", fontWeight: "600" }}>No</Text>
            </Button>
            <Button
              onPress={handleLogoutConfirm}
              style={{
                flex: 1,
                backgroundColor: "#dc2626",
                paddingVertical: 12,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "white", fontWeight: "600" }}>Yes</Text>
            </Button>
          </View>
        }
      />

      {/* Toast overlay */}
      <ToastContainer />

      {/* Bottom nav */}
      <EmployeeNavigationBar onLogoutPress={() => setShowLogoutDialog(true)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 80,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#16a34a",
  },
  welcomeText: {
    fontSize: 16,
    color: "#6b7280",
    marginTop: 4,
  },
  menuButton: {
    padding: 8,
  },
  summaryCards: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  summaryTitle: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 8,
  },
  summaryNumber: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#374151",
  },
  recentOrders: {
    paddingHorizontal: 20,
  },
  recentOrdersTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#374151",
    marginBottom: 16,
  },
  filterTabs: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
    padding: 4,
    marginBottom: 16,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: "center",
  },
  activeFilterTab: {
    backgroundColor: "#fff",
  },
  filterTabText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  activeFilterTabText: {
    color: "#374151",
    fontWeight: "600",
  },
  ordersList: {
    maxHeight: 300,
  },
  orderItem: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  orderInfo: {
    marginLeft: 12,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#374151",
  },
  orderDetails: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 2,
  },
  takeOrderButton: {
    backgroundColor: "#16a34a",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  takeOrderText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
});

export default EmployeeDashboard;
