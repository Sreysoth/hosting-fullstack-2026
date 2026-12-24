<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\MenuItem;
use Exception;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        return Category::withCount('menuItems')
            ->with('menuItems')
            ->orderBy('id', 'asc')
            ->get();
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validate = $request->validate([
            'name' => 'required|string|max:255|unique:categories,name',
            'menu_item_ids' => 'sometimes|array',
            'menu_item_ids.*' => 'integer|exists:menu_items,id',
        ]);

        try {
            $category = Category::create([
                'name' => $validate['name'],
            ]);

            if (!empty($validate['menu_item_ids'])) {
                $category->menuItems()->syncWithoutDetaching($validate['menu_item_ids']);
            }

            return response()->json(
                $category->load('menuItems')->loadCount('menuItems'),
                201
            );
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            return response()->json([
                'error' => 'Failed to create category',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        try {
            $category = Category::withCount('menuItems')
                ->with('menuItems')
                ->findOrFail($id);
            return $category;
        } catch (ModelNotFoundException $e) {
            return response()->json([
                'error' => 'Category not found',
            ], 404);
        }
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $validate = $request->validate([
            'name' => 'required|string|max:255|unique:categories,name,' . $id,
            'menu_item_ids' => 'sometimes|array',
            'menu_item_ids.*' => 'integer|exists:menu_items,id',
        ]);

        try {
            $category = Category::findOrFail($id);
            $category->update([
                'name' => $validate['name'],
            ]);

            if (!empty($validate['menu_item_ids'])) {
                $category->menuItems()->syncWithoutDetaching($validate['menu_item_ids']);
            }

            return response()->json(
                $category->load('menuItems')->loadCount('menuItems')
            );
        } catch (ModelNotFoundException $e) {
            return response()->json([
                'error' => 'Category not found',
            ], 404);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            return response()->json([
                'error' => 'Failed to update Category',
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        try{
            $category = Category::findOrFail($id);
            $category->delete();
        
            return response()->json([
                'message' => 'Category deleted sucessfully'
            ], 200);
        }
        catch (ModelNotFoundException $e){
            return response()->json([
                'error' => 'Category not found',
            ], 404);
        }
        
    }
}