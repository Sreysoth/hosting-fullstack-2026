<?php

namespace Tests\Feature;

use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_sreysoth_user_can_login(): void
    {
        $this->seed(UserSeeder::class);

        $response = $this->postJson('/api/login', [
            'email' => 'sreysoth@gmail.com',
            'password' => '123456789',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'sreysoth@gmail.com')
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonStructure([
                'data' => ['token', 'token_type', 'user'],
            ]);
    }

    public function test_login_fails_with_invalid_password(): void
    {
        $this->seed(UserSeeder::class);

        $response = $this->postJson('/api/login', [
            'email' => 'sreysoth@gmail.com',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('success', false);
    }

    public function test_user_created_via_users_endpoint_can_login(): void
    {
        $createResponse = $this->postJson('/api/users', [
            'name' => 'New Staff',
            'email' => 'newstaff@gmail.com',
            'password' => '123456',
            'role' => 'staff',
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('email', 'newstaff@gmail.com');

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'newstaff@gmail.com',
            'password' => '123456',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'newstaff@gmail.com');
    }
}
