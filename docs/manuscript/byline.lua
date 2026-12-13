-- Pandoc uses the displayed author for indexing unless author-meta is separate.
-- This manuscript has one byline. Reject a second author in place of an affiliation.
function Meta(meta)
  local function field(key)
    local value = meta[key]
    if pandoc.utils.type(value) ~= 'Inlines' or not pandoc.utils.stringify(value):match('%S') then
      error('Expected one non-empty ' .. key .. ' in manuscript config.yaml')
    end
    return value
  end
  local author = field('author')
  local affiliation = field('affiliation')
  meta['author-meta'] = pandoc.MetaList({author})
  meta.author = author .. {pandoc.LineBreak(), pandoc.Emph(affiliation)}
  if FORMAT:match('html') then
    meta['include-before'] = pandoc.MetaBlocks({
      pandoc.Para({pandoc.Image('A queued task can start or be cancelled. A running task can complete, retry, fail or be cancelled.', 'figures/cover.png')}),
      pandoc.Para({pandoc.Image('A registered agent needs capacity and a matching capability set.', 'figures/graphical-abstract.png')}),
    })
  end
  return meta
end
