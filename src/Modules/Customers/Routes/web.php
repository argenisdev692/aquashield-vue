<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\Customers\Http\Controllers\CustomerController;
use Modules\Customers\Http\Controllers\CustomerExportController;
use Modules\Customers\Http\Controllers\CustomerPropertyController;
use Modules\Customers\Http\Controllers\PropertyController;
use Modules\Customers\Http\Controllers\PropertyExportController;
use Shared\Domain\Enums\Permission;

$can = static fn (Permission $permission): string => 'permission:'.$permission->value;

Route::middleware(['web', 'auth', 'verified', 'throttle:60,1'])
    ->prefix('customers')
    ->name('customers.')
    ->group(function () use ($can): void {
        Route::get('/', [CustomerController::class, 'index'])->middleware($can(Permission::ViewAnyCustomer))->name('index');

        Route::get('/create', [CustomerController::class, 'create'])->middleware($can(Permission::CreateCustomer))->name('create');

        Route::post('/', [CustomerController::class, 'store'])->middleware($can(Permission::CreateCustomer))->name('store');

        Route::get('/export/{format}', CustomerExportController::class)
            ->whereIn('format', ['csv', 'xlsx', 'pdf'])
            ->middleware([$can(Permission::ExportCustomer), 'throttle:10,1,customer-exports'])
            ->name('export');

        Route::post('/bulk-delete', [CustomerController::class, 'bulkDelete'])
            ->middleware($can(Permission::BulkDeleteCustomer))
            ->name('bulk-delete');

        Route::post('/bulk-restore', [CustomerController::class, 'bulkRestore'])
            ->middleware($can(Permission::BulkRestoreCustomer))
            ->name('bulk-restore');

        Route::get('/{uuid}', [CustomerController::class, 'show'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::ViewCustomer))
            ->name('show');

        Route::get('/{uuid}/edit', [CustomerController::class, 'edit'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::UpdateCustomer))
            ->name('edit');

        Route::put('/{uuid}', [CustomerController::class, 'update'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::UpdateCustomer))
            ->name('update');

        // The search of the link dialog lists properties, so it asks for the list permission too.
        Route::get('/{uuid}/property-options', [CustomerPropertyController::class, 'propertyOptions'])
            ->whereUuid('uuid')
            ->middleware([$can(Permission::UpdateCustomer), $can(Permission::ViewAnyProperty)])
            ->name('property-options');

        // Naming a property takes the right to see properties as well: `SetPropertyRoleRequest` asks the same.
        Route::put('/{uuid}/properties/{property}', [CustomerPropertyController::class, 'update'])
            ->whereUuid(['uuid', 'property'])
            ->middleware([$can(Permission::UpdateCustomer), $can(Permission::ViewProperty)])
            ->name('properties.update');

        Route::delete('/{uuid}/properties/{property}', [CustomerPropertyController::class, 'destroy'])
            ->whereUuid(['uuid', 'property'])
            ->middleware($can(Permission::UpdateCustomer))
            ->name('properties.destroy');

        Route::delete('/{uuid}', [CustomerController::class, 'destroy'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::DeleteCustomer))
            ->name('destroy');

        Route::patch('/{uuid}/restore', [CustomerController::class, 'restore'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::RestoreCustomer))
            ->name('restore');
    });

Route::middleware(['web', 'auth', 'verified', 'throttle:60,1'])
    ->prefix('properties')
    ->name('properties.')
    ->group(function () use ($can): void {
        Route::get('/', [PropertyController::class, 'index'])->middleware($can(Permission::ViewAnyProperty))->name('index');

        Route::get('/create', [PropertyController::class, 'create'])->middleware($can(Permission::CreateProperty))->name('create');

        Route::post('/', [PropertyController::class, 'store'])->middleware($can(Permission::CreateProperty))->name('store');

        Route::get('/export/{format}', PropertyExportController::class)
            ->whereIn('format', ['csv', 'xlsx', 'pdf'])
            ->middleware([$can(Permission::ExportProperty), 'throttle:10,1,property-exports'])
            ->name('export');

        Route::post('/bulk-delete', [PropertyController::class, 'bulkDelete'])
            ->middleware($can(Permission::BulkDeleteProperty))
            ->name('bulk-delete');

        Route::post('/bulk-restore', [PropertyController::class, 'bulkRestore'])
            ->middleware($can(Permission::BulkRestoreProperty))
            ->name('bulk-restore');

        Route::get('/{uuid}', [PropertyController::class, 'show'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::ViewProperty))
            ->name('show');

        Route::get('/{uuid}/customer-options', [CustomerPropertyController::class, 'customerOptions'])
            ->whereUuid('uuid')
            ->middleware([$can(Permission::UpdateCustomer), $can(Permission::ViewAnyCustomer)])
            ->name('customer-options');

        Route::get('/{uuid}/edit', [PropertyController::class, 'edit'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::UpdateProperty))
            ->name('edit');

        Route::put('/{uuid}', [PropertyController::class, 'update'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::UpdateProperty))
            ->name('update');

        Route::delete('/{uuid}', [PropertyController::class, 'destroy'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::DeleteProperty))
            ->name('destroy');

        Route::patch('/{uuid}/restore', [PropertyController::class, 'restore'])
            ->whereUuid('uuid')
            ->middleware($can(Permission::RestoreProperty))
            ->name('restore');
    });
