<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    protected $fillable = [
        'name',
    ];

    public function menuItems()
    {
        return $this->belongsToMany(MenuItem::class, 'category_menu_item')->withTimestamps();
    }
}