import { EntityManager, ObjectLiteral, Repository } from 'typeorm';

export const repositoryFor = <T extends ObjectLiteral>(
    fallback: Repository<T>,
    manager?: EntityManager
): Repository<T> => (manager ? manager.getRepository(fallback.target) : fallback);
