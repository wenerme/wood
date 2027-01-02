single_quoted_string = "'" parts:("''" { return "'"; } / [^'\0])* "'" { return parts.join(""); }
