import { Route } from '@angular/router';

import { ShellComponent } from '../components/shell/shell.component';
import { requireLogin, requireOwner } from '../services/auth.service';

export const appRoutes: Array<Route> = [
    {
        path: 'login',
        loadComponent: () => import('../pages/login/login.page').then((m) => m.LoginPage)
    },
    {
        path: '',
        component: ShellComponent,
        canActivate: [requireLogin],
        children: [
            { path: '', pathMatch: 'full', redirectTo: 'list' },
            {
                path: 'list',
                loadComponent: () => import('../pages/list/list.page').then((m) => m.ListPage)
            },
            {
                path: 'scan',
                loadComponent: () => import('../pages/scan/scan.page').then((m) => m.ScanPage)
            },
            {
                path: 'inbox',
                loadComponent: () => import('../pages/inbox/inbox.page').then((m) => m.InboxPage)
            },
            {
                path: 'recipes',
                loadComponent: () => import('../pages/recipes/recipes.page').then((m) => m.RecipesPage)
            },
            {
                path: 'recipes/new',
                loadComponent: () => import('../pages/recipe/recipe.page').then((m) => m.RecipePage)
            },
            {
                path: 'recipes/:id',
                loadComponent: () => import('../pages/recipe/recipe.page').then((m) => m.RecipePage)
            },
            {
                path: 'cards',
                loadComponent: () => import('../pages/cards/cards.page').then((m) => m.CardsPage)
            },
            {
                path: 'cards/:id',
                loadComponent: () => import('../pages/card/card.page').then((m) => m.CardPage)
            },
            {
                path: 'catalog',
                canActivate: [requireOwner],
                loadComponent: () => import('../pages/catalog/catalog.page').then((m) => m.CatalogPage)
            },
            {
                path: 'catalog/:id',
                loadComponent: () => import('../pages/item/item.page').then((m) => m.ItemPage)
            },
            {
                path: 'history',
                canActivate: [requireOwner],
                loadComponent: () => import('../pages/history/history.page').then((m) => m.HistoryPage)
            },
            {
                path: 'log',
                canActivate: [requireOwner],
                loadComponent: () => import('../pages/log/log.page').then((m) => m.LogPage)
            },
            {
                path: 'sounds',
                canActivate: [requireOwner],
                loadComponent: () => import('../pages/sounds/sounds.page').then((m) => m.SoundsPage)
            },
            {
                path: 'design',
                canActivate: [requireOwner],
                loadComponent: () => import('../pages/design/design.page').then((m) => m.DesignPage)
            },
            {
                path: 'remarks',
                loadComponent: () => import('../pages/remarks/remarks.page').then((m) => m.RemarksPage)
            },
            {
                path: 'changelog',
                loadComponent: () => import('../pages/changelog/changelog.page').then((m) => m.ChangelogPage)
            },
            {
                path: 'system',
                loadComponent: () => import('../pages/system/system.page').then((m) => m.SystemPage)
            }
        ]
    },
    { path: '**', redirectTo: 'list' }
];
