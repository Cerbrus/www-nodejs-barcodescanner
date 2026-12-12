import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';

import { MembershipCardService } from '../../core/services/membership-card.service';
import { MembershipCardEntity } from '../../data/entities';
import { MembershipCardDto } from '../dto/membership-card.dto';
import { CurrentAccount } from '../guards/account.decorator';
import { Account } from '../http';

@Controller({ path: 'membership-cards', version: '1' })
export class MembershipCardController {
    constructor(private readonly cards: MembershipCardService) {}

    @Get()
    public getAll(@CurrentAccount() { email }: Account): Promise<Array<MembershipCardEntity>> {
        return this.cards.getAll(email);
    }

    @Post()
    public create(
        @Body() { name = '', details = '', ...card }: MembershipCardDto,
        @CurrentAccount() { email }: Account
    ): Promise<MembershipCardEntity> {
        return this.cards.create(email, { ...card, name, details });
    }

    @Put(':id')
    public update(
        @Param('id', ParseIntPipe) id: number,
        @Body() { name = '', details = '', ...card }: MembershipCardDto,
        @CurrentAccount() { email }: Account
    ): Promise<MembershipCardEntity> {
        return this.cards.update(email, id, { ...card, name, details });
    }

    @Delete(':id')
    @HttpCode(204)
    public delete(@Param('id', ParseIntPipe) id: number, @CurrentAccount() { email }: Account): Promise<void> {
        return this.cards.delete(email, id);
    }
}
