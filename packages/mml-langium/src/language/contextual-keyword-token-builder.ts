import {DefaultTokenBuilder} from 'langium';
import type {GrammarAST} from 'langium';
import type {TokenType} from 'chevrotain';

const contextualIdentifierKeywords = new Set([
    'readonly',
    'volatile',
    'transient',
    'unsettable',
    'derived',
    'unique',
    'ordered',
    'id',
    'resolve',
    'containment'
]);

export class ContextualKeywordTokenBuilder extends DefaultTokenBuilder {
    protected override buildKeywordToken(
        keyword: GrammarAST.Keyword,
        terminalTokens: TokenType[],
        caseInsensitive: boolean
    ): TokenType {
        const tokenType = super.buildKeywordToken(keyword, terminalTokens, caseInsensitive);
        if (contextualIdentifierKeywords.has(keyword.value)) {
            const identifierToken = terminalTokens.find(token => token.name === 'ID');
            if (!identifierToken) {
                throw new Error('The ID terminal is required for contextual modifier keywords.');
            }
            // Keep the modifier keyword while accepting it anywhere the grammar expects an ID.
            tokenType.CATEGORIES = [identifierToken];
        }
        return tokenType;
    }
}
