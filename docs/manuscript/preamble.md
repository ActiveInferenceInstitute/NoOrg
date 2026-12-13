\usepackage{amsmath}
\usepackage{amssymb}
\usepackage{booktabs}
\usepackage{longtable}
\usepackage{microtype}
\usepackage{graphicx}
% Pandoc inserts the title before the contents. Give each plate its own page.
\AtBeginDocument{%
  \let\noorgtitle\maketitle
  \renewcommand{\maketitle}{%
    \noorgtitle\thispagestyle{empty}%
    \vfill\noindent\makebox[\linewidth][c]{\includegraphics[width=0.82\paperwidth,height=0.47\textheight,keepaspectratio]{docs/manuscript/art/cover.png}}%
    \par\vfill\clearpage
    \thispagestyle{empty}\vspace*{\fill}%
    \noindent\makebox[\linewidth][c]{\includegraphics[width=0.82\paperwidth,height=0.94\textheight,keepaspectratio]{docs/manuscript/art/graphical-abstract.png}}%
    \par\vspace*{\fill}\clearpage
  }%
}
