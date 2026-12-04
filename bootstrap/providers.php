<?php

declare(strict_types=1);
use App\Providers\AppServiceProvider;
use App\Providers\ConsoleServiceProvider;
use App\Providers\FortifyServiceProvider;
use App\Providers\TelescopeServiceProvider;
use App\Providers\TypeScriptTransformerServiceProvider;
use Modules\AccessControl\Providers\AccessControlServiceProvider;
use Modules\ActivityLog\Providers\ActivityLogServiceProvider;
use Modules\Backups\Providers\BackupsServiceProvider;
use Modules\Blog\Providers\BlogServiceProvider;
use Modules\Campaigns\Providers\CampaignServiceProvider;
use Modules\CompanyData\Providers\CompanyServiceProvider;
use Modules\ContactSupport\Providers\ContactSupportServiceProvider;
use Modules\InsuranceCompanies\Providers\InsuranceCompaniesServiceProvider;
use Modules\LeadAppointment\Providers\LeadAppointmentServiceProvider;
use Modules\Post\Providers\PostServiceProvider;
use Modules\SocialMedia\Providers\SocialMediaServiceProvider;
use Modules\Users\Providers\UsersServiceProvider;
use Modules\TypeDamages\Providers\TypeDamagesServiceProvider;
use Modules\CauseOfLosses\Providers\CauseOfLossesServiceProvider;
use Modules\ServiceCategories\Providers\ServiceCategoriesServiceProvider;
use Modules\PublicCompanies\Providers\PublicCompaniesServiceProvider;
use Modules\AllianceCompanies\Providers\AllianceCompaniesServiceProvider;
use Modules\MortgageCompanies\Providers\MortgageCompaniesServiceProvider;
use Shared\Providers\SharedServiceProvider;

return [
    AppServiceProvider::class,
    ConsoleServiceProvider::class,
    FortifyServiceProvider::class,
    TelescopeServiceProvider::class,
    TypeScriptTransformerServiceProvider::class,
    AccessControlServiceProvider::class,
    ActivityLogServiceProvider::class,
    BackupsServiceProvider::class,
    BlogServiceProvider::class,
    CampaignServiceProvider::class,
    CompanyServiceProvider::class,
    ContactSupportServiceProvider::class,
    InsuranceCompaniesServiceProvider::class,
    LeadAppointmentServiceProvider::class,
    PostServiceProvider::class,
    SocialMediaServiceProvider::class,
    UsersServiceProvider::class,
    TypeDamagesServiceProvider::class,
    CauseOfLossesServiceProvider::class,
    ServiceCategoriesServiceProvider::class,
    PublicCompaniesServiceProvider::class,
    AllianceCompaniesServiceProvider::class,
    MortgageCompaniesServiceProvider::class,
    SharedServiceProvider::class,
];
