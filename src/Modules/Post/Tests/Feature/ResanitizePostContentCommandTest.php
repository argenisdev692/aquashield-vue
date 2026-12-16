<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Blog\Models\BlogCategory;
use Modules\Post\Infrastructure\Persistence\Eloquent\Models\PostEloquentModel;

uses(RefreshDatabase::class);

function postWithBody(string $body): PostEloquentModel
{
    return PostEloquentModel::factory()->create([
        'category_id' => BlogCategory::factory()->create()->id,
        'post_content' => $body,
    ]);
}

const HIDDEN_MARKUP_BODY = '<p>Body</p><!--> <img src=x onerror=alert(1)> -->';

it('only reports unless told to apply', function (): void {
    $post = postWithBody(HIDDEN_MARKUP_BODY);

    $this->artisan('posts:resanitize')->assertSuccessful();

    expect($post->refresh()->post_content)->toBe(HIDDEN_MARKUP_BODY);
});

it('cleans stored bodies, trashed posts included', function (): void {
    $live = postWithBody(HIDDEN_MARKUP_BODY);
    $trashed = postWithBody(HIDDEN_MARKUP_BODY);
    $trashed->delete();

    $this->artisan('posts:resanitize', ['--apply' => true])->assertSuccessful();

    expect($live->refresh()->post_content)->not->toContain('<!')->not->toContain('<img')
        ->and(PostEloquentModel::withTrashed()->find($trashed->id)?->post_content)->not->toContain('<img');
});

it('leaves a body that would end up empty', function (): void {
    $post = postWithBody('<script>alert(1)</script>');

    $this->artisan('posts:resanitize', ['--apply' => true])->assertSuccessful();

    expect($post->refresh()->post_content)->toBe('<script>alert(1)</script>');
});
