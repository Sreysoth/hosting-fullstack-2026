<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('category_menu_item', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('categories')->onDelete('cascade');
            $table->foreignId('menu_item_id')->constrained('menu_items')->onDelete('cascade');
            $table->timestamps();
            $table->unique(['category_id', 'menu_item_id']);
        });

        $existingItems = DB::table('menu_items')
            ->whereNotNull('category_id')
            ->select('id', 'category_id')
            ->get();

        $now = now();
        $rows = [];
        foreach ($existingItems as $item) {
            $rows[] = [
                'category_id' => $item->category_id,
                'menu_item_id' => $item->id,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (!empty($rows)) {
            DB::table('category_menu_item')->insertOrIgnore($rows);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('category_menu_item');
    }
};
