import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';

import { CatalogService } from '../../core/services/catalog.service';
import { RecipeService } from '../../core/services/recipe.service';
import { CatalogItemEntity } from '../../data/entities';
import { CatalogItemCreateDto } from '../dto/catalog-item-create.dto';
import { CatalogItemUpdateDto } from '../dto/catalog-item-update.dto';
import { DraftReplacementDto } from '../dto/draft-replacement.dto';
import { OwnerOnly } from '../guards/owner.decorator';

@Controller({ path: 'catalog', version: '1' })
export class CatalogController {
    constructor(
        private readonly catalog: CatalogService,
        private readonly recipes: RecipeService
    ) {}

    @Get()
    public getItems(@Query('search') search?: string): Promise<Array<CatalogItemEntity>> {
        return this.catalog.getItems(search);
    }

    @Get(':id')
    public async getItem(
        @Param('id', ParseIntPipe) id: number
    ): Promise<CatalogItemEntity & { defaultIcon?: string; recipeCount: number }> {
        const item = await this.catalog.getItem(id);

        return {
            ...item,
            defaultIcon: this.catalog.defaultIcon(item.name),
            recipeCount: await this.recipes.countUsing(id)
        };
    }

    @Post()
    public createItem(@Body() item: CatalogItemCreateDto): Promise<CatalogItemEntity> {
        return this.catalog.createItem(item);
    }

    @Patch(':id')
    public updateItem(
        @Param('id', ParseIntPipe) id: number,
        @Body() item: CatalogItemUpdateDto
    ): Promise<CatalogItemEntity> {
        return this.catalog.updateItem(id, item);
    }

    @Post(':id/confirmation')
    @OwnerOnly()
    public confirmDraft(@Param('id', ParseIntPipe) id: number): Promise<CatalogItemEntity> {
        return this.catalog.confirmDraft(id);
    }

    @Post(':id/replacement')
    @OwnerOnly()
    @HttpCode(204)
    public replaceDraft(
        @Param('id', ParseIntPipe) id: number,
        @Body() { catalogItemId }: DraftReplacementDto
    ): Promise<void> {
        return this.recipes.replaceDraft(id, catalogItemId);
    }

    @Delete(':id')
    @HttpCode(204)
    public deleteItem(@Param('id', ParseIntPipe) id: number): Promise<void> {
        return this.catalog.deleteItem(id);
    }
}
