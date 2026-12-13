import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MembershipCardInput, cardProblem, cleanCard } from '@barcodescanner/shared';

import { MembershipCardEntity } from '../../data/entities';
import { EventsService } from './events.service';

@Injectable()
export class MembershipCardService {
    constructor(
        @InjectRepository(MembershipCardEntity) private readonly cards: Repository<MembershipCardEntity>,
        private readonly events: EventsService
    ) {}

    public getAll(account: string): Promise<Array<MembershipCardEntity>> {
        return this.cards.find({ where: { account }, order: { favourite: 'DESC', id: 'ASC' } });
    }

    public async create(account: string, input: MembershipCardInput): Promise<MembershipCardEntity> {
        const card = await this.cards.save(
            this.cards.create({ ...this.checked(input), account, createdAt: new Date() })
        );
        this.events.emit('membership_card', { cardId: card.id });

        return card;
    }

    public async update(account: string, id: number, input: MembershipCardInput): Promise<MembershipCardEntity> {
        const card = await this.cards.save({ ...(await this.get(account, id)), ...this.checked(input) });
        this.events.emit('membership_card', { cardId: id });

        return card;
    }

    public async delete(account: string, id: number): Promise<void> {
        await this.cards.remove(await this.get(account, id));
        this.events.emit('membership_card', { cardId: id, deleted: true });
    }

    private async get(account: string, id: number): Promise<MembershipCardEntity> {
        const card = await this.cards.findOneBy({ id, account });
        if (!card) {
            throw new NotFoundException(`Membership card ${id} does not exist`);
        }

        return card;
    }

    private checked(input: MembershipCardInput): MembershipCardInput {
        const problem = cardProblem(input);
        if (problem) {
            throw new BadRequestException(`The ${problem} of this membership card is missing or does not fit`);
        }

        return cleanCard(input);
    }
}
