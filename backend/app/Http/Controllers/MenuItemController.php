<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\MenuItem;
use App\Models\Category;
use Exception;

class MenuItemController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $search = $request->input('search');

        //==== dynamic ====
        $sortBy = $request->input('sortBy') ?: 'id';
        $sortDir = $request->input('sortDir') ?: 'desc';


        // ==== static =====
        // $sortBy = $request->query('sortBy', 'id');
        // $sortDir = $request->query('sortDir', 'desc');

        // Get limit for pagination (default to 10 if not provided)
        $limit   = $request->query('limit', 10);



        // Combine search and relationship loading into a single query chain
        $menuItems = MenuItem::with(['category', 'categories'])
            ->when($search, function($query, $search) {
                return $query->where('name', 'LIKE', "%{$search}%");
            })
            // add sort by and sort direction
            ->orderBy($sortBy, $sortDir)
            //search>orderBy($sortBy, $sortDir)
            ->get();

        return response()->json($menuItems);

        
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $categories = Category::all();
        return response()->json($categories);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $this->validateMenuItem($request);
        $categoryIds = $this->extractCategoryIds($validated);
        $data = collect($validated)->except('category_ids')->all();
        $data['category_id'] = $categoryIds[0];

        $menuItem = MenuItem::create($data);
        $menuItem->categories()->sync($categoryIds);
        $menuItem->load(['category', 'categories']);

        return response()->json([
            'message' => 'MenuItem stored successfully',
            'menuItem' => $menuItem
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $menuItem = MenuItem::with(['OrderItems', 'category', 'categories'])->findOrFail($id);
        return response()->json($menuItem);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $validated = $this->validateMenuItem($request);
        $categoryIds = $this->extractCategoryIds($validated);
        $data = collect($validated)->except('category_ids')->all();
        $data['category_id'] = $categoryIds[0];

        try {
            $menuItem = MenuItem::findOrFail($id);
            $menuItem->update($data);
            $menuItem->categories()->sync($categoryIds);
            $menuItem->load(['category', 'categories']);

            return response()->json([
                'message' => 'MenuItem updated successfully',
                'menuItem' => $menuItem
            ], 200);

        } catch (Exception $e) {
            return response()->json([
                'error' => 'Failed to update Menu',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    private function validateMenuItem(Request $request): array
    {
        return $request->validate([
            'category_id' => 'required_without:category_ids|nullable|exists:categories,id',
            'category_ids' => 'required_without:category_id|array|min:1',
            'category_ids.*' => 'integer|exists:categories,id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:500',
            'price' => 'required|numeric|min:0',
            'image' => 'nullable|string',
            'status' => 'required|in:available,unavailable',
        ]);
    }

    private function extractCategoryIds(array $validated): array
    {
        $ids = $validated['category_ids'] ?? [];
        if (empty($ids) && !empty($validated['category_id'])) {
            $ids = [$validated['category_id']];
        }
        return array_values(array_unique(array_map('intval', $ids)));
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        // Fixed: Correct syntax for finding and deleting
        $menuItem = MenuItem::findOrFail($id);
        $menuItem->delete();

        return response()->json([
            'message' => 'Menu is deleted'
        ], 200);
    }
}