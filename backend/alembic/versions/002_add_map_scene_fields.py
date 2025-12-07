"""add map scene fields

Revision ID: 002
Revises: 001
Create Date: 2025-12-03

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '002'
down_revision: Union[str, None] = '001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add new columns to maps table
    op.add_column('maps', sa.Column('scene_type', sa.String(50), nullable=False, server_default='snow'))
    op.add_column('maps', sa.Column('obstacle_count', sa.Integer(), nullable=False, server_default='15'))
    op.add_column('maps', sa.Column('obstacle_size_factor', sa.Float(), nullable=False, server_default='1.0'))
    op.add_column('maps', sa.Column('obstacle_min_size', sa.Integer(), nullable=False, server_default='40'))
    op.add_column('maps', sa.Column('obstacle_max_size', sa.Integer(), nullable=False, server_default='120'))


def downgrade() -> None:
    op.drop_column('maps', 'obstacle_max_size')
    op.drop_column('maps', 'obstacle_min_size')
    op.drop_column('maps', 'obstacle_size_factor')
    op.drop_column('maps', 'obstacle_count')
    op.drop_column('maps', 'scene_type')

