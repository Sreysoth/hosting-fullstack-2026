<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Order;
use App\Models\Payment;
use App\Models\RestaurantTable;


class OrderController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $search = $request->input('search');

        //dynamic: you can edit code and change the sortBy and sortDir values but you need to determinte the shortBy as name or id ...
        $sortBy = $request->input('sortBy') ?: 'id'; // e.g., choose the  'name' or 'id' 
        $sortDir = $request->input('sortDir') ?: 'desc'; // e.g., sort direction from small to big or sort direction from big to small.

        // //Static: you can't edit or change the code because it determine already.
        // $sortBy = $request->query('sortBy', 'id'); // Default sort by 'id'
        // $sortDir = $request->query('sortDir', 'desc'); // descending order

        // Get limit for pagination (default to 10 if not provided)
        $limit = $request->query('limit', 10);

        // Combine search and relationship loading into a single query chain
        $orders = Order::with(['user', 'table', 'orderItems', 'payment'])
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('status', 'LIKE', "%{$search}%")
                        ->orWhere('payment_status', 'LIKE', "%{$search}%")
                        ->orWhereHas('user', function ($uq) use ($search) {
                            $uq->where('name', 'LIKE', "%{$search}%");
                        })
                        ->orWhereHas('table', function ($tq) use ($search) {
                            $tq->whereRaw('CAST(table_number AS TEXT) LIKE ?', ["%{$search}%"]);
                        });

                    if (is_numeric(ltrim($search, '#'))) {
                        $q->orWhere('id', (int) ltrim($search, '#'));
                    }
                });
            })

            //add sort by and sort directiion
            ->orderBy($sortBy, $sortDir)


            //pagination: when you dertimine your page to show the limite of data which you want to show in your page. 
            //you can use limit to determine the number of data to show in your page. 

            
            // ->get(); //when you limit (pagination) you need to use paginate instead of get;
            ->paginate($limit); // Use paginate for pagination
            
        return response()->json($orders);
    }

    /**
     * Show the form for creating a new resource of order.
     */
    public function create()
    {
        return response()->json([
            'message' => 'Create a new order'
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'user_id' => 'required|exists:user_login,id',
            'table_id' => 'required|exists:restaurant_tables,id',
            'subtotal' => 'required|numeric',
            'total_discount' => 'required|numeric',
            'total_amount' => 'required|numeric',
            'status' => 'required|in:Pending,Preparing,Ready,Completed,Cancelled',
            'payment_status' => 'required|in:Unpaid,Paid',
        ]);

        $table = RestaurantTable::find($validated['table_id']);
        if (!$table || $table->status !== 'available') {
            return response()->json([
                'message' => 'Selected table is not available',
            ], 422);
        }

        $order = Order::create($validated);
        if (!in_array($order->status, ['Completed', 'Cancelled'], true)) {
            $table->update(['status' => 'occupied']);
        }
        $this->syncPaymentRecord($order);


        return response()->json([
            'message' => 'Order created successfully',
            'order' => $order
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json(['message' => 'Order not found'], 404);
        }
        $order->load(['user', 'table', 'orderItems.menuItem', 'payment']);
        return response()->json($order);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json([
                'message' => 'Order not found',
            ], 404);
        }
        return response()->json($order);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json([
                'message' => 'Order not found',
            ], 404);
        }

        $validated = $request->validate([
            'user_id' => 'required|exists:user_login,id',
            'table_id' => 'required|exists:restaurant_tables,id',
            'subtotal' => 'required|numeric',
            'total_discount' => 'required|numeric',
            'total_amount' => 'required|numeric',
            'status' => 'required|in:Pending,Preparing,Ready,Completed,Cancelled',
            'payment_status' => 'required|in:Unpaid,Paid',
            'payment_method' => 'nullable|in:Cash,ABA,ACLEDA,KHQR',
        ]);

        $previousTableId = $order->table_id;
        $order->update($validated);
        $this->syncTableStatus($order->table_id, $order->status);
        if ((int) $previousTableId !== (int) $order->table_id) {
            $this->releaseTableIfIdle($previousTableId);
        }
        $this->syncPaymentRecord($order, $validated['payment_method'] ?? null);
        $order->load(['user', 'table', 'orderItems.menuItem', 'payment']);

        return response()->json([
            'message' => 'Order updated successfully',
            'order' => $order
        ]);
    }

    /**
     * Keep the payments table in sync when an order is marked Paid or Unpaid.
     */
    private function syncPaymentRecord(Order $order, ?string $paymentMethod = null): void
    {
        $existing = Payment::where('order_id', $order->id)->first();

        if ($order->payment_status === 'Paid') {
            $method = $paymentMethod ?? $existing?->payment_method ?? 'Cash';
            Payment::updateOrCreate(
                ['order_id' => $order->id],
                [
                    'amount' => $order->total_amount,
                    'payment_method' => $method,
                    'payment_status' => 'Completed',
                    'transaction_id' => $existing?->transaction_id ?: Payment::generateTransactionId($method),
                    'paid_at' => $existing?->paid_at ?? now(),
                ]
            );
            return;
        }

        if ($existing) {
            $existing->update([
                'payment_status' => 'Pending',
                'paid_at' => null,
            ]);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json([
                'message' => 'Order Not Found'
            ], 404);
        }

        $tableId = $order->table_id;
        $order->delete();
        $this->releaseTableIfIdle($tableId);
        return response()->json([
            'message' => 'Order deleted successfully'
        ]);
    }

    private function syncTableStatus(?int $tableId, string $orderStatus): void
    {
        if (!$tableId) {
            return;
        }
        if (in_array($orderStatus, ['Completed', 'Cancelled'], true)) {
            $this->releaseTableIfIdle($tableId);
            return;
        }
        RestaurantTable::where('id', $tableId)->update(['status' => 'occupied']);
    }

    private function releaseTableIfIdle(?int $tableId): void
    {
        if (!$tableId) {
            return;
        }
        $hasActiveOrder = Order::where('table_id', $tableId)
            ->whereNotIn('status', ['Completed', 'Cancelled'])
            ->exists();
        if (!$hasActiveOrder) {
            RestaurantTable::where('id', $tableId)->update(['status' => 'available']);
        }
    }
}
